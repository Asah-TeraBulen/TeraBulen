import request from 'supertest'
import { describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const apply = (user, body = { shop_name: 'Warung Bu Siti' }) => api().post('/api/v1/me/wholesale-application').set(as(user)).send(body)
const admin = async () => as(await makeUser({ role: 'owner', phone: '6281299999999' }))

describe('pengajuan akun warung oleh pembeli', () => {
  test('belum pernah mengajukan → 404; ajukan → 201 pending + notifikasi pemilik', async () => {
    const user = await makeUser()
    expect((await api().get('/api/v1/me/wholesale-application').set(as(user))).status).toBe(404)
    const r = await apply(user, { shop_name: ' Warung Bu Siti ', shop_address: '', note: 'Belanja tiap minggu' })
    expect(r.status).toBe(201)
    expect(r.body).toMatchObject({ status: 'pending', shop_name: 'Warung Bu Siti', shop_address: null, note: 'Belanja tiap minggu', decided_at: null })
    const got = await api().get('/api/v1/me/wholesale-application').set(as(user))
    expect(got.body.id).toBe(r.body.id)
    const me = await api().get('/api/v1/me').set(as(user))
    expect(me.body).toMatchObject({ shop_name: 'Warung Bu Siti', price_tier: 'retail', wholesale_status: 'pending' })
    const n = await query('select type, application_id from notifications')
    expect(n.rows).toEqual([{ type: 'wholesale_application', application_id: r.body.id }])
  })

  test('pending atau sudah disetujui → 409 APPLICATION_EXISTS; ditolak → boleh mengajukan lagi', async () => {
    const user = await makeUser()
    const first = await apply(user)
    expect((await apply(user)).body.error.code).toBe('APPLICATION_EXISTS')
    const owner = await admin()
    await api().post(`/api/v1/admin/wholesale-applications/${first.body.id}/reject`).set(owner).send({ message: 'Alamat belum jelas' })
    const again = await apply(user)
    expect(again.status).toBe(201)
    await api().post(`/api/v1/admin/wholesale-applications/${again.body.id}/approve`).set(owner).send()
    expect((await apply(user)).status).toBe(409)
  })

  test('tanpa nama warung → 422; tamu → 401', async () => {
    const user = await makeUser()
    expect((await apply(user, { shop_name: '  ' })).body.error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'shop_name' })
    expect((await api().post('/api/v1/me/wholesale-application').send({ shop_name: 'W' })).status).toBe(401)
  })
})

describe('pemilik memutuskan pengajuan', () => {
  test('daftar per status dengan pencarian, paging, counts, dan order_count', async () => {
    const owner = await admin()
    const a = await makeUser({ name: 'Siti', phone: '6281200000101' })
    const b = await makeUser({ name: 'Budi', phone: '6281200000102' })
    await apply(a, { shop_name: 'Warung Siti' })
    const rb = await apply(b, { shop_name: 'Toko Budi' })
    await api().post(`/api/v1/admin/wholesale-applications/${rb.body.id}/approve`).set(owner).send()

    const pending = await api().get('/api/v1/admin/wholesale-applications').set(owner)
    expect(pending.body).toMatchObject({ page: 1, limit: 20, total: 1, counts: { pending: 1, approved: 1, rejected: 0 } })
    expect(pending.body.items[0]).toMatchObject({ shop_name: 'Warung Siti', customer: { id: a.id, name: 'Siti', phone: '6281200000101', order_count: 0 } })

    const search = await api().get('/api/v1/admin/wholesale-applications?status=approved&q=budi').set(owner)
    expect(search.body.items.map((i) => i.shop_name)).toEqual(['Toko Budi'])
    const none = await api().get('/api/v1/admin/wholesale-applications?q=100%25').set(owner)
    expect(none.body).toMatchObject({ items: [], total: 0 })
  })

  test('setujui → price_tier wholesale, notifikasi terbaca; putuskan lagi → 409 INVALID_STATUS', async () => {
    const owner = await admin()
    const user = await makeUser()
    const app = await apply(user)
    const r = await api().post(`/api/v1/admin/wholesale-applications/${app.body.id}/approve`).set(owner).send()
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ status: 'approved', customer: { id: user.id } })
    expect(r.body.decided_at).not.toBeNull()
    const me = await api().get('/api/v1/me').set(as(user))
    expect(me.body).toMatchObject({ price_tier: 'wholesale', wholesale_status: 'approved' })
    expect((await query('select count(*)::int as n from notifications where read_at is null')).rows[0].n).toBe(0)
    const again = await api().post(`/api/v1/admin/wholesale-applications/${app.body.id}/reject`).set(owner).send({})
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('INVALID_STATUS')
  })

  test('tolak dengan pesan → pembeli tetap eceran dan melihat pesannya', async () => {
    const owner = await admin()
    const user = await makeUser()
    const app = await apply(user)
    const r = await api().post(`/api/v1/admin/wholesale-applications/${app.body.id}/reject`).set(owner).send({ message: 'Alamat belum jelas' })
    expect(r.body).toMatchObject({ status: 'rejected', rejection_message: 'Alamat belum jelas' })
    const me = await api().get('/api/v1/me').set(as(user))
    expect(me.body).toMatchObject({ price_tier: 'retail', wholesale_status: 'rejected' })
  })

  test('pengajuan tidak ada → 404; pembeli biasa → 403', async () => {
    const owner = await admin()
    expect((await api().post('/api/v1/admin/wholesale-applications/999/approve').set(owner).send()).status).toBe(404)
    const user = await makeUser()
    expect((await api().get('/api/v1/admin/wholesale-applications').set(as(user))).status).toBe(403)
  })

  test('cabut ke eceran lewat price-tier; pembeli boleh mengajukan lagi; pemilik/akun tak ada → 404', async () => {
    const owner = await admin()
    const user = await makeUser()
    const app = await apply(user)
    await api().post(`/api/v1/admin/wholesale-applications/${app.body.id}/approve`).set(owner).send()
    const r = await api().post(`/api/v1/admin/customers/${user.id}/price-tier`).set(owner).send({ price_tier: 'retail' })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ id: user.id, price_tier: 'retail' })
    expect((await apply(user)).status).toBe(201)
    expect((await api().post('/api/v1/admin/customers/999/price-tier').set(owner).send({ price_tier: 'retail' })).status).toBe(404)
    expect((await api().post(`/api/v1/admin/customers/${user.id}/price-tier`).set(owner).send({ price_tier: 'vip' })).status).toBe(422)
  })
})

test('daftar pengajuan: halaman setelah halaman terakhir tetap memberi total, sesuai filter q', async () => {
  const owner = await admin()
  await apply(await makeUser({ name: 'Siti', phone: '6281200000101' }))
  await apply(await makeUser({ name: 'Budi', phone: '6281200000102' }), { shop_name: 'Toko Budi' })
  const r = await api().get('/api/v1/admin/wholesale-applications?status=pending&q=siti&page=2&limit=1').set(owner)
  expect(r.body).toMatchObject({ items: [], page: 2, limit: 1, total: 1 })
})
