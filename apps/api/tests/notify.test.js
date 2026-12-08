import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import { sendMail } from '../src/lib/mail.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

vi.mock('../src/lib/mail.js', () => ({ sendMail: vi.fn(async () => true) }))
vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadObject: vi.fn(async () => {}),
  signedUrl: vi.fn(async (bucket, path) => `https://storage.test/${bucket}/${path}`),
}))

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
const ADDRESS = 'Jl. Manisi Rahasia 77'

let owner, buyer, product, order
const upload = () => api().post(`/api/v1/orders/${order.id}/payment-proof`).set(as(buyer)).attach('image', PNG, 'b.png')
const verify = () => api().post(`/api/v1/admin/orders/${order.id}/verify`).set(as(owner)).send()
const setStatus = (status) => api().post(`/api/v1/admin/orders/${order.id}/status`).set(as(owner)).send({ status })
const calls = () => sendMail.mock.calls.map((c) => c[0])
const buyerCalls = () => calls().filter((m) => m.to && m.to !== 'pemilik@contoh.com')

const originalOwnerEmail = env.OWNER_NOTIFY_EMAIL
beforeEach(async () => {
  env.OWNER_NOTIFY_EMAIL = 'pemilik@contoh.com'
  await query(`insert into store (id, name, address, lat, lng, whatsapp, opening_hours) values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100', '[]')`)
  owner = await makeUser({ role: 'owner', phone: '6281299999999' })
  buyer = await makeUser({ name: 'Siti' })
  await query('update users set email = $2, email_verified_at = now() where id = $1', [buyer.id, 'beli@contoh.com'])
  product = await makeProduct({ stock: 10 })
  const r = await api()
    .post('/api/v1/orders')
    .set(as(buyer))
    .send({
      items: [{ product_id: product.id, qty: 2 }],
      fulfillment: 'delivery', address: ADDRESS, lat: -6.91, lng: 107.7,
      recipient_name: 'Siti', recipient_phone: '081234567890',
    })
  order = r.body
  sendMail.mockReset()
  sendMail.mockImplementation(async () => true)
})
afterEach(() => {
  env.OWNER_NOTIFY_EMAIL = originalOwnerEmail
})

describe('email pesanan', () => {
  test('unggah bukti mengirim email ke pemilik', async () => {
    expect((await upload()).status).toBe(200)
    expect(calls()).toEqual([
      expect.objectContaining({ to: 'pemilik@contoh.com', subject: expect.stringMatching(/^Bukti bayar masuk: /) }),
    ])
    expect(calls()[0].text).toContain('Siti mengirim bukti bayar Rp')
    expect(calls()[0].text).toContain('http://localhost:5173/dashboard-pemilik')
  })

  test('OWNER_NOTIFY_EMAIL kosong: unggah bukti tetap 200', async () => {
    env.OWNER_NOTIFY_EMAIL = undefined
    expect((await upload()).status).toBe(200)
  })

  test('verifikasi mengirim email ke pembeli', async () => {
    await upload()
    sendMail.mockClear()
    expect((await verify()).status).toBe(200)
    expect(calls()).toHaveLength(1)
    const mail = calls()[0]
    expect(mail.to).toBe('beli@contoh.com')
    expect(mail.subject).toBe('Pembayaran diterima: ' + order.code)
    expect(mail.text).toContain(`/pesanan/${order.id}`)
    expect(mail.text).not.toContain(ADDRESS)
    expect(mail.text).toMatch(/Tera Bulen · Email otomatis, tidak perlu dibalas\.$/)
  })

  test('tolak memuat alasan', async () => {
    await upload()
    sendMail.mockClear()
    const r = await api().post(`/api/v1/admin/orders/${order.id}/reject`).set(as(owner)).send({ reason: 'amount_mismatch', message: 'Kurang Rp 5.000' })
    expect(r.status).toBe(200)
    const mail = calls()[0]
    expect(mail.subject).toBe('Pembayaran ditolak: ' + order.code)
    expect(mail.text).toContain('Nominal transfer tidak sesuai')
    expect(mail.text).toContain('Kurang Rp 5.000')
  })

  test('stok kurang, tidak ada email', async () => {
    await upload()
    sendMail.mockClear()
    await query('update products set stock = 1 where id = $1', [product.id])
    expect((await verify()).status).toBe(409)
    expect(buyerCalls()).toEqual([])
  })

  test('tanpa email, tidak mengirim', async () => {
    await query('update users set email = null where id = $1', [buyer.id])
    await upload()
    sendMail.mockClear()
    expect((await verify()).status).toBe(200)
    expect(buyerCalls()).toEqual([])
  })

  test('email belum dikonfirmasi, tidak mengirim', async () => {
    await query('update users set email_verified_at = null where id = $1', [buyer.id])
    await upload()
    sendMail.mockClear()
    expect((await verify()).status).toBe(200)
    expect(calls().filter((m) => m.to === 'beli@contoh.com')).toEqual([])
  })

  test('diantar mengirim email, completed tidak mengirim', async () => {
    await upload()
    await verify()
    sendMail.mockClear()
    expect((await setStatus('out_for_delivery')).status).toBe(200)
    expect(calls().map((m) => m.subject)).toEqual(['Pesanan sedang diantar: ' + order.code])
    sendMail.mockClear()
    expect((await setStatus('completed')).status).toBe(200)
    expect(sendMail).not.toHaveBeenCalled()
  })

  test('notifikasi gagal tidak menggagalkan request', async () => {
    await upload()
    sendMail.mockImplementation(async () => {
      throw new Error('SMTP mati')
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await verify()).status).toBe(200)
  })
})

describe('email pengajuan warung', () => {
  test('pengajuan warung dan keputusannya', async () => {
    const r = await api().post('/api/v1/me/wholesale-application').set(as(buyer)).send({ shop_name: 'Warung Bu Siti' })
    expect(r.status).toBe(201)
    expect(calls()).toEqual([
      expect.objectContaining({ to: 'pemilik@contoh.com', subject: 'Pengajuan akun warung: Warung Bu Siti' }),
    ])
    sendMail.mockClear()
    expect((await api().post(`/api/v1/admin/wholesale-applications/${r.body.id}/approve`).set(as(owner)).send()).status).toBe(200)
    expect(calls()).toEqual([expect.objectContaining({ to: 'beli@contoh.com', subject: 'Akun warung disetujui' })])
    expect(calls()[0].text).toContain('http://localhost:5173/katalog')
  })

  test('ditolak memuat pesan pemilik', async () => {
    const r = await api().post('/api/v1/me/wholesale-application').set(as(buyer)).send({ shop_name: 'Warung Bu Siti' })
    sendMail.mockClear()
    await api().post(`/api/v1/admin/wholesale-applications/${r.body.id}/reject`).set(as(owner)).send({ message: 'Alamat belum jelas' })
    expect(calls()[0]).toMatchObject({ to: 'beli@contoh.com', subject: 'Pengajuan akun warung ditolak' })
    expect(calls()[0].text).toContain('Alamat belum jelas')
  })

  test('email belum dikonfirmasi, keputusan tidak dikirim', async () => {
    await query('update users set email_verified_at = null where id = $1', [buyer.id])
    const r = await api().post('/api/v1/me/wholesale-application').set(as(buyer)).send({ shop_name: 'Warung Bu Siti' })
    sendMail.mockClear()
    await api().post(`/api/v1/admin/wholesale-applications/${r.body.id}/approve`).set(as(owner)).send()
    expect(calls().filter((m) => m.to === 'beli@contoh.com')).toEqual([])
  })

  test('daftar dengan nama warung mengirim email ke pemilik', async () => {
    const r = await api().post('/api/v1/auth/register').send({
      name: 'Budi', shop_name: 'Warung Budi', phone: '081211112222', password: 'Kopi-Pagi-Manisi-9',
    })
    expect(r.status).toBe(201)
    expect(r.body.user.shop_name).toBe('Warung Budi')
    expect(calls()).toEqual([expect.objectContaining({ to: 'pemilik@contoh.com', subject: 'Pengajuan akun warung: Warung Budi' })])
  })
})
