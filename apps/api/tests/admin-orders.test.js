import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadObject: vi.fn(async () => {}),
  signedUrl: vi.fn(async (bucket, path) => `https://storage.test/${bucket}/${path}`),
}))

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])

let owner, buyer, gula, mie, orderId
const stockOf = async (p) => (await query('select stock from products where id = $1', [p.id])).rows[0].stock
const verify = (id = orderId) => api().post(`/api/v1/admin/orders/${id}/verify`).set(as(owner)).send()
const reject = (body, id = orderId) => api().post(`/api/v1/admin/orders/${id}/reject`).set(as(owner)).send(body)

// Pesanan antar berisi 2 gula + 3 mie yang buktinya sudah diunggah.
beforeEach(async () => {
  await query(`insert into store (id, name, address, lat, lng, whatsapp, opening_hours) values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100', '[]')`)
  owner = await makeUser({ role: 'owner', phone: '6281299999999' })
  buyer = await makeUser({ name: 'Siti' })
  gula = await makeProduct({ stock: 10, name: 'Gula' })
  mie = await makeProduct({ stock: 5, name: 'Mie' })
  const r = await api()
    .post('/api/v1/orders')
    .set(as(buyer))
    .send({
      items: [{ product_id: gula.id, qty: 2 }, { product_id: mie.id, qty: 3 }],
      fulfillment: 'delivery', address: 'Jl. Manisi 1', lat: -6.91, lng: 107.7,
      recipient_name: 'Siti', recipient_phone: '081234567890',
    })
  orderId = r.body.id
  await api().post(`/api/v1/orders/${orderId}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')
})

describe('POST /admin/orders/{id}/verify', () => {
  test('stok sudah ditahan sejak checkout; verifikasi hanya ubah status; notifikasi terbaca', async () => {
    expect([await stockOf(gula), await stockOf(mie)]).toEqual([8, 2])
    const r = await verify()
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ status: 'processing', next_action: 'mark_out_for_delivery', customer: { id: buyer.id, name: 'Siti', price_tier: 'retail' } })
    expect([await stockOf(gula), await stockOf(mie)]).toEqual([8, 2])
    expect(r.body.timeline.slice(0, 4).map((s) => s.state)).toEqual(['done', 'done', 'done', 'current'])
    expect((await query('select count(*)::int n from notifications where read_at is null and order_id is not null')).rows[0].n).toBe(0)
  })

  test('diverifikasi dua kali → 409 INVALID_STATUS, stok tidak berubah', async () => {
    await verify()
    const again = await verify()
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('INVALID_STATUS')
    expect(await stockOf(gula)).toBe(8)
  })

  test('verifikasi bersamaan hanya satu yang berhasil', async () => {
    const results = await Promise.all([verify(), verify(), verify()])
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409])
    expect(await stockOf(gula)).toBe(8)
  })

  test('verifikasi tetap berhasil walau stok produk sekarang 0', async () => {
    await query('update products set stock = 0')
    expect((await verify()).status).toBe(200)
    expect(await stockOf(gula)).toBe(0)
  })

  test('pesanan menunggu verifikasi tidak ditandai stok kurang walau stok produk 0', async () => {
    await query('update products set stock = 0')
    const r = await api().get(`/api/v1/admin/orders/${orderId}`).set(as(owner))
    expect(r.body.items.map((i) => i.stock_sufficient)).toEqual([true, true])
  })

  test('pesanan ditolak yang stoknya kini kurang → stock_sufficient false', async () => {
    await reject({ reason: 'other' })
    await query('update products set stock = 1 where id = $1', [mie.id])
    const r = await api().get(`/api/v1/admin/orders/${orderId}`).set(as(owner))
    expect(r.body.items).toMatchObject([{ stock_sufficient: true }, { stock_sufficient: false, current_stock: 1 }])
  })

  test('pesanan tidak ada → 404; pembeli → 403', async () => {
    expect((await verify(9999)).status).toBe(404)
    expect((await api().post(`/api/v1/admin/orders/${orderId}/verify`).set(as(buyer)).send()).status).toBe(403)
  })
})

describe('POST /admin/orders/{id}/reject', () => {
  test('payment_rejected dengan alasan; pembeli melihatnya dan bisa unggah ulang; stok kembali', async () => {
    const r = await reject({ reason: 'amount_mismatch', message: 'Transfer kurang Rp 1.000' })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ status: 'payment_rejected', next_action: null, rejection: { reason: 'amount_mismatch', message: 'Transfer kurang Rp 1.000' } })
    expect(await stockOf(gula)).toBe(10)
    const mine = await api().get(`/api/v1/orders/${orderId}`).set(as(buyer))
    expect(mine.body.rejection.reason).toBe('amount_mismatch')
    const again = await api().post(`/api/v1/orders/${orderId}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')
    expect(again.body).toMatchObject({ status: 'awaiting_verification', rejection: null })
  })

  test('tolak → stok kembali; unggah ulang menahan lagi; tolak lagi tidak menggandakan', async () => {
    await reject({ reason: 'not_received', message: 'Bukti palsu' })
    expect([await stockOf(gula), await stockOf(mie)]).toEqual([10, 5])
    await api().post(`/api/v1/orders/${orderId}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')
    expect([await stockOf(gula), await stockOf(mie)]).toEqual([8, 2])
    await reject({ reason: 'other' })
    expect([await stockOf(gula), await stockOf(mie)]).toEqual([10, 5])
  })

  test('ditolak lalu stok dibeli orang lain → unggah ulang 409 INSUFFICIENT_STOCK, tetap payment_rejected, stok utuh', async () => {
    await reject({ reason: 'unreadable' })
    await query('update products set stock = 1 where id = $1', [mie.id])
    const r = await api().post(`/api/v1/orders/${orderId}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')
    expect(r.status).toBe(409)
    expect(r.body.error).toMatchObject({ code: 'INSUFFICIENT_STOCK', details: [{ product_id: mie.id, name: 'Mie', qty: 3, current_stock: 1 }] })
    expect((await api().get(`/api/v1/orders/${orderId}`).set(as(buyer))).body.status).toBe('payment_rejected')
    expect([await stockOf(gula), await stockOf(mie)]).toEqual([10, 1])
  })

  test('alasan tidak dikenal → 422; bukan menunggu verifikasi → 409', async () => {
    expect((await reject({ reason: 'lainnya' })).body.error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'reason' })
    await verify()
    expect((await reject({ reason: 'other' })).body.error.code).toBe('INVALID_STATUS')
  })
})

describe('GET /admin/orders & POST /admin/orders/{id}/status', () => {
  test('daftar pesanan dengan filter status, pencarian, counts, dan items_preview', async () => {
    const r = await api().get('/api/v1/admin/orders?status=awaiting_verification&q=Siti').set(as(owner))
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({
      page: 1,
      total: 1,
      counts: { all: 1, awaiting_verification: 1, processing: 0, completed: 0, rejected: 0, cancelled: 0 },
    })
    expect(r.body.items[0]).toMatchObject({ id: orderId, customer_name: 'Siti', items_preview: 'Gula, Mie' })
  })

  test('transisi tahap: processing → out_for_delivery → completed; transisi salah → 409 INVALID_TRANSITION', async () => {
    expect((await api().post(`/api/v1/admin/orders/${orderId}/status`).set(as(owner)).send({ status: 'completed' })).body.error.code).toBe('INVALID_TRANSITION')
    await verify()
    expect((await api().post(`/api/v1/admin/orders/${orderId}/status`).set(as(owner)).send({ status: 'ready_for_pickup' })).body.error.code).toBe('INVALID_TRANSITION')
    const out = await api().post(`/api/v1/admin/orders/${orderId}/status`).set(as(owner)).send({ status: 'out_for_delivery' })
    expect(out.status).toBe(200)
    expect(out.body).toMatchObject({ status: 'out_for_delivery', next_action: 'mark_completed' })
    const done = await api().post(`/api/v1/admin/orders/${orderId}/status`).set(as(owner)).send({ status: 'completed' })
    expect(done.status).toBe(200)
    expect(done.body).toMatchObject({ status: 'completed', next_action: null })
  })
})

test('filter cancelled: hanya pesanan yang dibatalkan pembeli, counts.cancelled ikut', async () => {
  await query(`update orders set status = 'cancelled' where id = $1`, [orderId])
  const r = await api().get('/api/v1/admin/orders?status=cancelled').set(as(owner))
  expect(r.status).toBe(200)
  expect(r.body.items.map((o) => o.id)).toEqual([orderId])
  expect(r.body.counts.cancelled).toBe(1)
  expect((await api().get('/api/v1/admin/orders?status=rejected').set(as(owner))).body.total).toBe(0)
})
