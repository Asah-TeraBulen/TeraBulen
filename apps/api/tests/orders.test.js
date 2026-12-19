import request from 'supertest'
import { beforeEach, describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { expireOverdue, resetExpireThrottle } from '../src/services/orders.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const ISO_WIB = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+07:00$/
const NEAR = { lat: -6.91, lng: 107.7 } // 1,11 km dari toko
const FAR = { lat: -6.95, lng: 107.7 } // 5,56 km

const pickup = (items) => ({ items, fulfillment: 'pickup', recipient_name: 'Siti', recipient_phone: '081234567890' })
const delivery = (items, at = NEAR) => ({ ...pickup(items), fulfillment: 'delivery', address: 'Jl. Manisi 1', ...at })
const create = (user, body) => api().post('/api/v1/orders').set(as(user)).send(body)
const stockOf = async (id) => (await query('select stock from products where id = $1', [id])).rows[0].stock

beforeEach(() =>
  query(`insert into store (id, name, address, lat, lng, whatsapp, opening_hours) values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100', '[]')`),
)

describe('POST /orders', () => {
  test('antar saat toko belum diisi → 404 NOT_FOUND, pesanan tidak dibuat', async () => {
    await query('delete from store')
    const p = await makeProduct()
    const r = await create(await makeUser(), delivery([{ product_id: p.id, qty: 1 }]))
    expect(r.status).toBe(404)
    expect(r.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Data toko belum diisi.' })
    expect((await query('select count(*)::int as n from orders')).rows[0].n).toBe(0)
  })

  test('pemilik ditolak 403 FORBIDDEN dan tidak ada pesanan dibuat', async () => {
    const owner = await makeUser({ role: 'owner' })
    const p = await makeProduct({ stock: 10 })
    const r = await create(owner, pickup([{ product_id: p.id, qty: 1 }]))
    expect(r.status).toBe(403)
    expect(r.body.error.code).toBe('FORBIDDEN')
    const { rows } = await query('select count(*)::int as n from orders')
    expect(rows[0].n).toBe(0)
  })

  test('antar: harga dari database, ongkir 10.000 di bawah 50.000, kode TB-xxxx, batas bayar 1 jam, stok langsung ditahan', async () => {
    const user = await makeUser()
    const a = await makeProduct({ retail_price: 5000, stock: 10, name: 'Gula' })
    const b = await makeProduct({ retail_price: 3000, stock: 10, name: 'Indomie', unit: 'BKS' })
    const r = await create(user, delivery([{ product_id: a.id, qty: 2 }, { product_id: b.id, qty: 3 }]))
    expect(r.status).toBe(201)
    expect(r.body).toMatchObject({
      code: 'TB-0001',
      status: 'awaiting_payment',
      fulfillment: 'delivery',
      price_tier: 'retail',
      subtotal: 19000,
      shipping_fee: 10000,
      total: 29000,
      recipient_phone: '6281234567890',
      delivery: { address: 'Jl. Manisi 1', lat: -6.91, lng: 107.7, distance_km: 1.11 },
      payment_proof: null,
      rejection: null,
    })
    expect(r.body.items).toEqual([
      { product_id: a.id, code: a.code, name: 'Gula', unit: 'PCS', unit_label: 'pcs', qty: 2, price: 5000, subtotal: 10000 },
      { product_id: b.id, code: b.code, name: 'Indomie', unit: 'BKS', unit_label: 'bungkus', qty: 3, price: 3000, subtotal: 9000 },
    ])
    const minutes = (new Date(r.body.pay_before) - new Date(r.body.created_at)) / 60000
    expect(Math.round(minutes)).toBe(60)
    expect(r.body.created_at).toMatch(ISO_WIB)
    expect(r.body.timeline.map((s) => [s.step, s.state])).toEqual([
      ['created', 'done'],
      ['proof_uploaded', 'current'],
      ['verified', 'upcoming'],
      ['prepared', 'upcoming'],
      ['out_for_delivery', 'upcoming'],
      ['completed', 'upcoming'],
    ])
    const { rows } = await query('select (select stock from products where id = $1) stock, (select type from notifications) n', [a.id])
    // Sejak migrasi 011 notifikasi new_order baru dibuat saat bukti bayar diunggah (lihat admin-dashboard.test.js).
    expect(rows[0]).toEqual({ stock: 8, n: null })
  })

  test('ambil di toko: tanpa ongkir dan tanpa alamat; akun warung memakai harga warung', async () => {
    const p = await makeProduct({ retail_price: 5000, wholesale_price: 4500 })
    const r = await create(await makeUser({ price_tier: 'wholesale' }), pickup([{ product_id: p.id, qty: 2 }]))
    expect(r.body).toMatchObject({ price_tier: 'wholesale', subtotal: 9000, shipping_fee: 0, total: 9000, delivery: null })
    expect(r.body.timeline[4].step).toBe('ready_for_pickup')
  })

  test('gratis ongkir mulai 50.000', async () => {
    const p = await makeProduct({ retail_price: 25000 })
    const r = await create(await makeUser(), delivery([{ product_id: p.id, qty: 2 }]))
    expect(r.body).toMatchObject({ subtotal: 50000, shipping_fee: 0, total: 50000 })
  })

  test('stok kurang → 409 INSUFFICIENT_STOCK dengan details; harga berubah → 409 PRICE_CHANGED; tidak ada pesanan dibuat', async () => {
    const user = await makeUser()
    const p = await makeProduct({ stock: 1, retail_price: 5000 })
    const stock = await create(user, pickup([{ product_id: p.id, qty: 2 }]))
    expect(stock.status).toBe(409)
    expect(stock.body.error.code).toBe('INSUFFICIENT_STOCK')
    expect(stock.body.error.details).toMatchObject([{ product_id: p.id, new_qty: 1, reason: 'stock_reduced' }])
    const price = await create(user, pickup([{ product_id: p.id, qty: 1, price: 4000 }]))
    expect(price.body.error).toMatchObject({ code: 'PRICE_CHANGED', details: [{ old_price: 4000, new_price: 5000 }] })
    expect((await query('select count(*)::int n from orders')).rows[0].n).toBe(0)
  })

  test('di luar 5 km → 422 OUT_OF_DELIVERY_RANGE; antar tanpa alamat → 422; keranjang kosong → 422', async () => {
    const user = await makeUser()
    const p = await makeProduct()
    const far = await create(user, delivery([{ product_id: p.id, qty: 1 }], FAR))
    expect(far.status).toBe(422)
    expect(far.body.error.code).toBe('OUT_OF_DELIVERY_RANGE')
    const noAddress = await create(user, { ...delivery([{ product_id: p.id, qty: 1 }]), address: '' })
    expect(noAddress.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'address' })
    expect((await create(user, pickup([]))).body.error.field).toBe('items')
  })
})

describe('membaca pesanan', () => {
  test('halaman setelah halaman terakhir: items kosong, total tetap jumlah pesanan di grup itu', async () => {
    const user = await makeUser()
    const p = await makeProduct()
    await create(user, pickup([{ product_id: p.id, qty: 1 }]))
    const done = await create(user, pickup([{ product_id: p.id, qty: 1 }]))
    await query(`update orders set status = 'completed' where id = $1`, [done.body.id])
    const r = await api().get('/api/v1/orders?group=active&page=2&limit=1').set(as(user))
    expect(r.body).toMatchObject({ items: [], page: 2, limit: 1, total: 1 })
  })

  test('pesanan orang lain → 404; tamu → 401', async () => {
    const p = await makeProduct()
    const r = await create(await makeUser(), pickup([{ product_id: p.id, qty: 1 }]))
    const other = await makeUser()
    expect((await api().get(`/api/v1/orders/${r.body.id}`).set(as(other))).status).toBe(404)
    expect((await api().get(`/api/v1/orders/${r.body.id}`)).status).toBe(401)
  })

  test('checkout menahan stok; dua checkout bersamaan untuk stok terakhir → satu 201, satu 409', async () => {
    const p = await makeProduct({ stock: 1 })
    const body = pickup([{ product_id: p.id, qty: 1 }])
    const [a, b] = [await makeUser(), await makeUser()]
    const results = await Promise.all([create(a, body), create(b, body)])
    expect(results.map((r) => r.status).sort()).toEqual([201, 409])
    expect(results.find((r) => r.status === 409).body.error.code).toBe('INSUFFICIENT_STOCK')
    expect(await stockOf(p.id)).toBe(0)
  })

  test('lewat 1 jam → expired dan stok kembali, dipicu dari /cart/validate; ekspirasi bersamaan tidak menggandakan', async () => {
    const p = await makeProduct({ stock: 5 })
    await create(await makeUser(), pickup([{ product_id: p.id, qty: 2 }]))
    expect(await stockOf(p.id)).toBe(3)
    await query(`update orders set pay_before = now() - interval '1 minute'`)
    resetExpireThrottle()
    const validate = () => api().post('/api/v1/cart/validate').send({ items: [{ product_id: p.id, qty: 1 }] })
    await Promise.all([validate(), validate()])
    expect(await stockOf(p.id)).toBe(5)
    expect((await query('select status from orders')).rows[0].status).toBe('expired')
  })

  test('lewat 1 jam belum bayar → expired dan pindah ke grup done', async () => {
    const user = await makeUser()
    const p = await makeProduct()
    const r = await create(user, pickup([{ product_id: p.id, qty: 1 }]))
    await query(`update orders set pay_before = now() - interval '1 minute'`)
    resetExpireThrottle()
    const got = await api().get(`/api/v1/orders/${r.body.id}`).set(as(user))
    expect(got.body.status).toBe('expired')
    expect(got.body.timeline.map((s) => s.state)).toEqual(['done', 'upcoming', 'upcoming', 'upcoming', 'upcoming', 'upcoming'])
    const active = await api().get('/api/v1/orders').set(as(user))
    expect(active.body).toMatchObject({ items: [], total: 0 })
    const done = await api().get('/api/v1/orders?group=done').set(as(user))
    expect(done.body.items).toMatchObject([{ id: r.body.id, status: 'expired', item_count: 1 }])
  })

  test('bukti ditolak → rejection tampil di detail dan daftar selesai; linimasa berhenti', async () => {
    const user = await makeUser()
    const p = await makeProduct()
    const r = await create(user, pickup([{ product_id: p.id, qty: 1 }]))
    await query(`update orders set status = 'payment_rejected'`)
    await query(`insert into order_events (order_id, status) values ($1, 'awaiting_verification')`, [r.body.id])
    await query(`insert into order_events (order_id, status, reason, message) values ($1, 'payment_rejected', 'amount_mismatch', 'Kurang Rp 1.000')`, [r.body.id])
    const got = await api().get(`/api/v1/orders/${r.body.id}`).set(as(user))
    expect(got.body.rejection).toMatchObject({ reason: 'amount_mismatch', message: 'Kurang Rp 1.000' })
    expect(got.body.timeline.map((s) => s.state)).toEqual(['done', 'upcoming', 'upcoming', 'upcoming', 'upcoming', 'upcoming'])
    const list = await api().get('/api/v1/orders?group=done').set(as(user))
    expect(list.body.items[0].rejection.reason).toBe('amount_mismatch')
  })

  test('/orders/last: 204 bila belum ada yang selesai; harga & stok terkini, produk tersembunyi dilewati', async () => {
    const user = await makeUser()
    expect((await api().get('/api/v1/orders/last').set(as(user))).status).toBe(204)
    const keep = await makeProduct({ retail_price: 5000 })
    const hide = await makeProduct()
    const r = await create(user, pickup([{ product_id: keep.id, qty: 2 }, { product_id: hide.id, qty: 1 }]))
    await query(`update orders set status = 'completed'`)
    await query(`update products set retail_price = 6000 where id = $1`, [keep.id])
    await query(`update products set is_active = false where id = $1`, [hide.id])
    const last = await api().get('/api/v1/orders/last').set(as(user))
    expect(last.body).toMatchObject({ id: r.body.id, code: r.body.code })
    expect(last.body.items).toMatchObject([{ product: { id: keep.id, price: 6000 }, qty: 2 }])
  })
})

describe('batas pesanan belum dibayar', () => {
  test('pesanan ke-4 yang belum dibayar → 409 TOO_MANY_UNPAID_ORDERS; stok tidak berubah; jumlah barang tidak dibatasi', async () => {
    const user = await makeUser()
    const p = await makeProduct({ stock: 100 })
    for (const qty of [1, 1, 40]) expect((await create(user, pickup([{ product_id: p.id, qty }]))).status).toBe(201)
    const r = await create(user, pickup([{ product_id: p.id, qty: 1 }]))
    expect(r.status).toBe(409)
    expect(r.body.error).toMatchObject({
      code: 'TOO_MANY_UNPAID_ORDERS',
      message: 'Kamu masih punya 3 pesanan yang belum dibayar. Bayar atau batalkan salah satunya dulu di Pesanan saya.',
    })
    expect(await stockOf(p.id)).toBe(58)
    expect((await query('select count(*)::int n from orders where user_id = $1', [user.id])).rows[0].n).toBe(3)
  })

  test('kuota kembali setelah batal atau kedaluwarsa; akun lain tidak terpengaruh', async () => {
    const user = await makeUser()
    const p = await makeProduct({ stock: 100 })
    const ids = []
    for (let i = 0; i < 3; i++) ids.push((await create(user, pickup([{ product_id: p.id, qty: 1 }]))).body.id)
    expect((await create(await makeUser(), pickup([{ product_id: p.id, qty: 1 }]))).status).toBe(201)
    await api().post(`/api/v1/orders/${ids[0]}/cancel`).set(as(user))
    expect((await create(user, pickup([{ product_id: p.id, qty: 1 }]))).status).toBe(201)
    await query(`update orders set pay_before = now() - interval '1 minute' where id = $1`, [ids[1]])
    expect((await create(user, pickup([{ product_id: p.id, qty: 1 }]))).status).toBe(201)
  })

  test('4 checkout bersamaan dari akun yang sudah punya 2 pesanan belum dibayar → hanya 1 yang 201', async () => {
    const user = await makeUser()
    const p = await makeProduct({ stock: 100 })
    for (let i = 0; i < 2; i++) await create(user, pickup([{ product_id: p.id, qty: 1 }]))
    const results = await Promise.all(Array.from({ length: 4 }, () => create(user, pickup([{ product_id: p.id, qty: 1 }]))))
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409])
  })
})

describe('throttle ekspirasi', () => {
  test('jalur baca dalam 10 detik setelah ekspirasi dilewati; jalur tulis (force) tetap mengekspirasi', async () => {
    const user = await makeUser()
    const p = await makeProduct({ stock: 5 })
    const r = await create(user, pickup([{ product_id: p.id, qty: 2 }])) // checkout memakai force, jadi jendela 10 detik baru dimulai
    await query(`update orders set pay_before = now() - interval '1 minute'`)
    const read = await api().get(`/api/v1/orders/${r.body.id}`).set(as(user))
    expect(read.body.status).toBe('awaiting_payment')
    expect(await stockOf(p.id)).toBe(3)
    const cancel = await api().post(`/api/v1/orders/${r.body.id}/cancel`).set(as(user))
    expect(cancel.status).toBe(409) // force mengekspirasi pesanan lebih dulu, jadi tidak bisa dibatalkan lagi
    expect(cancel.body.error.code).toBe('INVALID_STATUS')
    expect(await stockOf(p.id)).toBe(5)
  })

  test('dua ekspirasi paksa bersamaan tidak mengembalikan stok dua kali', async () => {
    const p = await makeProduct({ stock: 5 })
    await create(await makeUser(), pickup([{ product_id: p.id, qty: 2 }]))
    await query(`update orders set pay_before = now() - interval '1 minute'`)
    await Promise.all([expireOverdue({ force: true }), expireOverdue({ force: true })])
    expect(await stockOf(p.id)).toBe(5)
    expect((await query(`select count(*)::int as n from order_events where status = 'expired'`)).rows[0].n).toBe(1)
  })
})
