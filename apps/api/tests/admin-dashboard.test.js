import request from 'supertest'
import { beforeEach, describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })

let owner
beforeEach(async () => {
  await query(`insert into store (id, name, address, lat, lng, whatsapp, opening_hours) values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100', '[]')`)
  owner = await makeUser({ role: 'owner', phone: '6281299999999' })
})

describe('/admin/dashboard & /admin/notifications', () => {
  test('dasbor, jumlah notifikasi, daftar notifikasi, dan tandai dibaca', async () => {
    const buyer = await makeUser({ name: 'Budi' })
    const low = await makeProduct({ name: 'Minyak', stock: 2, low_stock_threshold: 5, ipos_sold_total: 20 })
    const created = await api()
      .post('/api/v1/orders')
      .set(as(buyer))
      .send({ items: [{ product_id: low.id, qty: 1 }], fulfillment: 'pickup', recipient_name: 'Budi', recipient_phone: '081234567890' })
    await query(`update orders set status = 'awaiting_verification' where id = $1`, [created.body.id])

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

    const read = await api().post('/api/v1/admin/notifications/read').set(as(owner)).send({})
    expect(read.status).toBe(204)
    expect((await api().get('/api/v1/admin/notifications/count').set(as(owner))).body.unread_count).toBe(0)
  })

  test('pesanan yang kedaluwarsa tidak lagi dihitung di notifikasi belum dibaca', async () => {
    const buyer = await makeUser()
    const p = await makeProduct()
    const body = { items: [{ product_id: p.id, qty: 1 }], fulfillment: 'pickup', recipient_name: 'Budi', recipient_phone: '081234567890' }
    const order = () => api().post('/api/v1/orders').set(as(buyer)).send(body)
    const late = await order()
    const fresh = await order()
    await query(`update orders set pay_before = now() - interval '1 minute' where id = $1`, [late.body.id])

    const count = await api().get('/api/v1/admin/notifications/count').set(as(owner))
    expect(count.body.unread_count).toBe(1)
    const list = await api().get('/api/v1/admin/notifications').set(as(owner))
    expect(list.body.find((n) => n.order_id === late.body.id).read).toBe(true)
    expect(list.body.find((n) => n.order_id === fresh.body.id).read).toBe(false)
  })
})
