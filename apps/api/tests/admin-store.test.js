import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { deleteObject } from '../src/lib/storage.js'
import { makeUser, tokenFor } from './helpers.js'

vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadObject: vi.fn(async () => {}),
  deleteObject: vi.fn(async () => {}),
  publicUrl: vi.fn((bucket, path) => `https://storage.test/public/${bucket}/${path}`),
}))

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const everyDay = Array.from({ length: 7 }, (_, day) => ({ day, open: '07:00', close: '18:00', closed: false }))

let owner, buyer
beforeEach(async () => {
  await query(
    `insert into store (id, name, address, lat, lng, whatsapp, opening_hours, qris_merchant_name)
     values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100000000', $1, 'Toko')`,
    [JSON.stringify(everyDay)],
  )
  owner = await makeUser({ role: 'owner', phone: '6281299999999' })
  buyer = await makeUser({ phone: '6281200000001' })
})

describe('PUT /admin/store/qris', () => {
  test('owner sukses mengunggah QRIS, GET /store memuat URL baru, dan file lama di bucket dihapus', async () => {
    const oldUrl = 'https://storage.test/public/products/store/qris-lama.png'
    await query('update store set qris_image_url = $1 where id = 1', [oldUrl])
    deleteObject.mockClear()

    const r = await api().put('/api/v1/admin/store/qris').set(as(owner)).attach('image', PNG, 'qris.png')
    expect(r.status).toBe(200)
    expect(r.body.qris_image_url).toMatch(/^https:\/\/storage\.test\/public\/products\/store\/qris-[0-9a-f-]+\.png$/)
    expect(deleteObject).toHaveBeenCalledWith('products', 'store/qris-lama.png')

    const store = await api().get('/api/v1/store')
    expect(store.status).toBe(200)
    expect(store.body.qris_image_url).toBe(r.body.qris_image_url)
  })

  test('tamu → 401; pembeli → 403; non-gambar → 415; >2 MB → 413', async () => {
    expect((await api().put('/api/v1/admin/store/qris').attach('image', PNG, 'q.png')).status).toBe(401)
    expect((await api().put('/api/v1/admin/store/qris').set(as(buyer)).attach('image', PNG, 'q.png')).status).toBe(403)

    const bad = await api().put('/api/v1/admin/store/qris').set(as(owner)).attach('image', Buffer.from('%PDF-1.4'), 'q.png')
    expect(bad.status).toBe(415)
    expect(bad.body.error.code).toBe('UNSUPPORTED_FILE')

    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)])
    const tooBig = await api().put('/api/v1/admin/store/qris').set(as(owner)).attach('image', big, 'q.png')
    expect(tooBig.status).toBe(413)
    expect(tooBig.body.error.code).toBe('FILE_TOO_LARGE')
  })
})

describe('PATCH /admin/store', () => {
  test('owner mengubah sebagian field tanpa menimpa field lain', async () => {
    const r = await api()
      .patch('/api/v1/admin/store')
      .set(as(owner))
      .send({ whatsapp: '6281234567899', qris_merchant_name: 'Tera Bulen Baru' })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ whatsapp: '6281234567899', qris_merchant_name: 'Tera Bulen Baru', address: 'Jl. Test' })
  })

  test('whatsapp salah → 422; opening_hours salah → 422; pembeli → 403', async () => {
    const badWa = await api().patch('/api/v1/admin/store').set(as(owner)).send({ whatsapp: '08123456789' })
    expect(badWa.status).toBe(422)
    expect(badWa.body.error.field).toBe('whatsapp')

    const badHours = await api()
      .patch('/api/v1/admin/store')
      .set(as(owner))
      .send({ opening_hours: everyDay.map((h) => (h.day === 0 ? { ...h, open: '18:00', close: '07:00' } : h)) })
    expect(badHours.status).toBe(422)

    const closedOk = await api()
      .patch('/api/v1/admin/store')
      .set(as(owner))
      .send({ opening_hours: everyDay.map((h) => (h.day === 0 ? { day: 0, open: '00:00', close: '00:00', closed: true } : h)) })
    expect(closedOk.status).toBe(200)

    expect((await api().patch('/api/v1/admin/store').set(as(buyer)).send({ address: 'X' })).status).toBe(403)
  })
})
