import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { signedUrl } from '../src/lib/storage.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

// Storage asli tidak dipanggil di tes; parsing multipart dan cek jenis file tetap kode asli.
const uploads = []
vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadObject: vi.fn(async (bucket, path, bytes, type) => uploads.push({ bucket, path, size: bytes.length, type })),
  signedUrl: vi.fn(async (bucket, path) => `https://storage.test/${bucket}/${path}?token=x`),
}))

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
const upload = (user, id, file = PNG, name = 'bukti.png') =>
  api().post(`/api/v1/orders/${id}/payment-proof`).set(as(user)).attach('image', file, name)

let user
let product
let orderId
const stockOf = async (id) => (await query('select stock from products where id = $1', [id])).rows[0].stock
beforeEach(async () => {
  uploads.length = 0
  user = await makeUser()
  product = await makeProduct({ stock: 1 })
  const r = await api()
    .post('/api/v1/orders')
    .set(as(user))
    .send({ items: [{ product_id: product.id, qty: 1 }], fulfillment: 'pickup', recipient_name: 'Siti', recipient_phone: '081234567890' })
  orderId = r.body.id
})

describe('POST /orders/{id}/payment-proof', () => {
  test('PNG diterima: disimpan di bucket proofs, status awaiting_verification, timeline maju, URL bukti ada di detail', async () => {
    const r = await upload(user, orderId)
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('awaiting_verification')
    expect(uploads).toEqual([{ bucket: 'proofs', path: expect.stringMatching(new RegExp(`^orders/${orderId}/[0-9a-f-]+\\.png$`)), size: PNG.length, type: 'image/png' }])
    expect(r.body.payment_proof.image_url).toBe(`https://storage.test/proofs/${uploads[0].path}?token=x`)
    expect(r.body.timeline.slice(0, 3).map((s) => s.state)).toEqual(['done', 'done', 'current'])
    expect(r.body.timeline[1].at).not.toBeNull()
  })

  test('unggah bukti tidak mengubah stok (sudah ditahan saat checkout)', async () => {
    expect(await stockOf(product.id)).toBe(0)
    await upload(user, orderId)
    expect(await stockOf(product.id)).toBe(0)
  })

  test('unggah ulang setelah ditolak memakai bukti terbaru; saat menunggu verifikasi → 409 INVALID_STATUS', async () => {
    await upload(user, orderId)
    expect((await upload(user, orderId, JPG, 'lagi.jpg')).body.error.code).toBe('INVALID_STATUS')
    await query(`update orders set status = 'payment_rejected'`)
    await query('update products set stock = stock + 1') // meniru releaseStock saat pemilik menolak
    const again = await upload(user, orderId, JPG, 'lagi.jpg')
    expect(again.body.status).toBe('awaiting_verification')
    expect(again.body.payment_proof.image_url).toContain('.jpg')
    expect((await query('select count(*)::int n from payment_proofs')).rows[0].n).toBe(2)
  })

  test('lewat batas bayar → 409 ORDER_EXPIRED, tidak ada file terunggah', async () => {
    await query(`update orders set pay_before = now() - interval '1 minute'`)
    const r = await upload(user, orderId)
    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('ORDER_EXPIRED')
    expect(uploads).toEqual([])
  })

  test('bukan JPG/PNG (dicek dari isi file) → 415; lebih dari 4 MB → 413; tanpa file → 422', async () => {
    const fake = await upload(user, orderId, Buffer.from('%PDF-1.4 bukan gambar'), 'bukti.png')
    expect(fake.status).toBe(415)
    expect(fake.body.error.code).toBe('UNSUPPORTED_FILE')
    const big = Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)])
    const tooBig = await upload(user, orderId, big)
    expect(tooBig.status).toBe(413)
    expect(tooBig.body.error.code).toBe('FILE_TOO_LARGE')
    const none = await api().post(`/api/v1/orders/${orderId}/payment-proof`).set(as(user)).field('note', 'x')
    expect(none.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'image' })
    expect(uploads).toEqual([])
  })

  test('pesanan orang lain → 404; tamu → 401', async () => {
    expect((await upload(await makeUser(), orderId)).status).toBe(404)
    expect((await api().post(`/api/v1/orders/${orderId}/payment-proof`).attach('image', PNG, 'b.png')).status).toBe(401)
  })

  test('URL bukti gagal dibuat → detail pembeli dan pemilik tetap 200 dengan image_url null', async () => {
    await upload(user, orderId)
    signedUrl.mockRejectedValueOnce(new Error('Supabase Storage 503'))
    const r = await api().get(`/api/v1/orders/${orderId}`).set(as(user))
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('awaiting_verification')
    expect(r.body.payment_proof).toMatchObject({ image_url: null, uploaded_at: expect.any(String) })

    const owner = await makeUser({ role: 'owner', phone: '6281299999999' })
    signedUrl.mockRejectedValueOnce(new Error('Supabase Storage 503'))
    const admin = await api().get(`/api/v1/admin/orders/${orderId}`).set(as(owner))
    expect(admin.status).toBe(200)
    expect(admin.body.payment_proof.image_url).toBeNull()
    expect(admin.body.next_action).toBe('verify')
  })
})

describe('POST /orders/{id}/cancel', () => {
  const cancel = (u, id) => api().post(`/api/v1/orders/${id}/cancel`).set(as(u))

  test('menunggu bayar → cancelled, masuk grup done, notifikasi pemilik terbaca', async () => {
    const r = await cancel(user, orderId)
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('cancelled')
    expect(r.body.timeline.map((s) => s.state)).toEqual(['done', 'upcoming', 'upcoming', 'upcoming', 'upcoming', 'upcoming'])
    expect((await api().get('/api/v1/orders?group=done').set(as(user))).body.total).toBe(1)
    expect((await query('select count(*)::int n from notifications where read_at is null')).rows[0].n).toBe(0)
    expect((await upload(user, orderId)).body.error.code).toBe('INVALID_STATUS')
  })

  test('pembeli membatalkan pesanan menunggu bayar → stok kembali', async () => {
    await cancel(user, orderId)
    expect(await stockOf(product.id)).toBe(1)
  })

  test('sudah kirim bukti → 409; pesanan orang lain → 404', async () => {
    expect((await cancel(await makeUser(), orderId)).status).toBe(404)
    await upload(user, orderId)
    const r = await cancel(user, orderId)
    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('INVALID_STATUS')
  })
})
