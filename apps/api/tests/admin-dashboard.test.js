import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { resetExpireThrottle } from '../src/services/orders.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadObject: vi.fn(async () => {}),
  signedUrl: vi.fn(async (bucket, path) => `https://storage.test/${bucket}/${path}`),
}))

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])

let owner
beforeEach(async () => {
  await query(`insert into store (id, name, address, lat, lng, whatsapp, opening_hours) values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100', '[]')`)
  owner = await makeUser({ role: 'owner', phone: '6281299999999' })
})

describe('/admin/dashboard & /admin/notifications', () => {
  test('notifikasi new_order baru muncul setelah bukti bayar diunggah, bukan saat checkout', async () => {
    const buyer = await makeUser({ name: 'Budi' })
    const low = await makeProduct({ name: 'Minyak', stock: 2, low_stock_threshold: 5, ipos_sold_total: 20 })
    const created = await api()
      .post('/api/v1/orders')
      .set(as(buyer))
      .send({ items: [{ product_id: low.id, qty: 1 }], fulfillment: 'pickup', recipient_name: 'Budi', recipient_phone: '081234567890' })

    // Sebelum bukti bayar diunggah: unread_count dan pending_verification harus 0.
    const beforeProof = await api().get('/api/v1/admin/notifications/count').set(as(owner))
    expect(beforeProof.body).toMatchObject({ unread_count: 0, pending_verification: 0, pending_wholesale: 0 })

    // Unggah bukti bayar → notifikasi new_order dibuat.
    const uploaded = await api().post(`/api/v1/orders/${created.body.id}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')
    expect(uploaded.status).toBe(200)

    const dash = await api().get('/api/v1/admin/dashboard').set(as(owner))
    expect(dash.status).toBe(200)
    expect(dash.body).toMatchObject({
      pending_wholesale_count: 0,
      unread_count: 1,
    })
    expect(dash.body.pending_verification).toHaveLength(1)
    expect(dash.body.low_stock[0]).toMatchObject({ id: low.id, stock: 1 }) // 1 ditahan pesanan Budi

    const count = await api().get('/api/v1/admin/notifications/count').set(as(owner))
    expect(count.body).toMatchObject({ unread_count: 1, pending_verification: 1, pending_wholesale: 0 })

    const list = await api().get('/api/v1/admin/notifications').set(as(owner))
    expect(list.body[0]).toMatchObject({ type: 'new_order', customer_name: 'Budi', read: false })

    // Verifikasi menandai notifikasi sudah dibaca.
    const verified = await api().post(`/api/v1/admin/orders/${created.body.id}/verify`).set(as(owner)).send()
    expect(verified.status).toBe(200)
    expect((await api().get('/api/v1/admin/notifications/count').set(as(owner))).body).toMatchObject({
      unread_count: 0,
      pending_verification: 0,
    })

    // Tandai dibaca manual tetap 204.
    const read = await api().post('/api/v1/admin/notifications/read').set(as(owner)).send({})
    expect(read.status).toBe(204)
  })

  test('pesanan yang kedaluwarsa tidak menambah hitungan notifikasi belum dibaca', async () => {
    const buyer = await makeUser()
    const p = await makeProduct()
    const body = { items: [{ product_id: p.id, qty: 1 }], fulfillment: 'pickup', recipient_name: 'Budi', recipient_phone: '081234567890' }
    const order = () => api().post('/api/v1/orders').set(as(buyer)).send(body)
    const late = await order()
    const fresh = await order()
    await query(`update orders set pay_before = now() - interval '1 minute' where id = $1`, [late.body.id])
    resetExpireThrottle()
    await api().post(`/api/v1/orders/${fresh.body.id}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')

    const count = await api().get('/api/v1/admin/notifications/count').set(as(owner))
    expect(count.body).toMatchObject({ unread_count: 1, pending_verification: 1 })
    const list = await api().get('/api/v1/admin/notifications').set(as(owner))
    expect(list.body).toHaveLength(1)
    expect(list.body[0]).toMatchObject({ order_id: fresh.body.id, read: false })
  })
})
