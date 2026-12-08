import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { sendMail } from '../src/lib/mail.js'

vi.mock('../src/lib/mail.js', () => ({ sendMail: vi.fn(async () => true) }))

const api = () => request(createApp())
const auth = (token) => ({ Authorization: `Bearer ${token}` })
let phoneSeq = 0
const register = (body = {}) =>
  api().post('/api/v1/auth/register').send({ name: 'Budi', phone: `08121111${String(++phoneSeq).padStart(4, '0')}`, password: 'Kopi-Pagi-Manisi-9', ...body })
const lastToken = () => sendMail.mock.calls.at(-1)[0].text.match(/token=([A-Za-z0-9_-]+)/)[1]
const confirm = (token) => api().post('/api/v1/auth/verify-email').send({ token })
const me = (token) => api().get('/api/v1/me').set(auth(token))
const resend = (token) => api().post('/api/v1/me/email-verification').set(auth(token)).send()

beforeEach(() => {
  sendMail.mockReset()
  sendMail.mockImplementation(async () => true)
})

describe('konfirmasi email', () => {
  test('daftar dengan email mengirim tautan', async () => {
    const r = await register({ email: 'budi@contoh.com' })
    expect(r.status).toBe(201)
    expect(r.body.user.email_verified).toBe(false)
    expect(sendMail).toHaveBeenCalledTimes(1)
    const mail = sendMail.mock.calls[0][0]
    expect(mail).toMatchObject({ to: 'budi@contoh.com', subject: 'Konfirmasi email Tera Bulen' })
    expect(mail.text).toContain('http://localhost:5173/konfirmasi-email?token=')
    expect(mail.text).toMatch(/^Halo Budi,\n\n/)
    expect(mail.text).toMatch(/Tera Bulen · Email otomatis, tidak perlu dibalas\.$/)
    const { rows } = await query('select token_hash from email_verifications')
    expect(rows[0].token_hash).not.toBe(lastToken())
  })

  test('batas 3 email konfirmasi per alamat per jam', async () => {
    for (let i = 0; i < 4; i++) expect((await register({ email: 'ramai@contoh.com' })).status).toBe(201)
    expect(sendMail.mock.calls.filter(([m]) => m.to === 'ramai@contoh.com')).toHaveLength(3)
  })

  test('daftar tanpa email tidak mengirim', async () => {
    const r = await register()
    expect(r.status).toBe(201)
    expect(r.body.user.email_verified).toBe(false)
    expect(sendMail).not.toHaveBeenCalled()
  })

  test('token benar mengonfirmasi', async () => {
    const r = await register({ email: 'budi@contoh.com' })
    const c = await confirm(lastToken())
    expect(c.status).toBe(200)
    expect(c.body).toEqual({ email_verified: true })
    expect((await me(r.body.token)).body.email_verified).toBe(true)
  })

  test('token dipakai dua kali', async () => {
    await register({ email: 'budi@contoh.com' })
    const token = lastToken()
    expect((await confirm(token)).status).toBe(200)
    const again = await confirm(token)
    expect(again.status).toBe(400)
    expect(again.body.error).toEqual({ code: 'INVALID_TOKEN', message: 'Tautan konfirmasi tidak berlaku. Minta tautan baru di Akun saya.' })
  })

  test('token kedaluwarsa', async () => {
    await register({ email: 'budi@contoh.com' })
    await query(`update email_verifications set expires_at = now() - interval '1 minute'`)
    const r = await confirm(lastToken())
    expect(r.status).toBe(400)
    expect(r.body.error.code).toBe('INVALID_TOKEN')
  })

  test('token acak', async () => {
    const r = await confirm('a'.repeat(43))
    expect(r.status).toBe(400)
    expect(r.body.error.code).toBe('INVALID_TOKEN')
  })

  test('token terlalu pendek ditolak validasi', async () => {
    expect((await confirm('pendek')).status).toBe(422)
  })

  test('token lama tidak berlaku setelah email diganti', async () => {
    const r = await register({ email: 'a@x.co' })
    const old = lastToken()
    await query(`update email_verifications set created_at = now() - interval '61 seconds'`)
    const p = await api().patch('/api/v1/me').set(auth(r.body.token)).send({ email: 'b@x.co' })
    expect(p.status).toBe(200)
    expect(p.body.email_verified).toBe(false)
    expect(sendMail.mock.calls.at(-1)[0].to).toBe('b@x.co')
    expect((await confirm(old)).status).toBe(400)
    expect((await me(r.body.token)).body.email_verified).toBe(false)
    expect((await confirm(lastToken())).status).toBe(200)
  })

  test('mengganti email yang sudah dikonfirmasi mereset status', async () => {
    const r = await register({ email: 'a@x.co' })
    await confirm(lastToken())
    await query(`update email_verifications set created_at = now() - interval '61 seconds'`)
    const p = await api().patch('/api/v1/me').set(auth(r.body.token)).send({ email: 'b@x.co' })
    expect(p.body.email_verified).toBe(false)
    const cleared = await api().patch('/api/v1/me').set(auth(r.body.token)).send({ email: null })
    expect(cleared.body).toMatchObject({ email: null, email_verified: false })
    expect(sendMail).toHaveBeenCalledTimes(2)
  })

  test('email diubah langsung setelah token dibuat: token ditolak, status tetap', async () => {
    const r = await register({ email: 'a@x.co' })
    await query(`update users set email = 'lain@x.co' where id = $1`, [r.body.user.id])
    const c = await confirm(lastToken())
    expect(c.status).toBe(400)
    expect(c.body.error.code).toBe('INVALID_TOKEN')
    const { rows } = await query('select email_verified_at from users where id = $1', [r.body.user.id])
    expect(rows[0].email_verified_at).toBeNull()
  })

  test('ganti email berulang dalam 60 detik: email disimpan, tautan hanya sekali', async () => {
    const r = await register()
    await api().patch('/api/v1/me').set(auth(r.body.token)).send({ email: 'satu@x.co' })
    const p = await api().patch('/api/v1/me').set(auth(r.body.token)).send({ email: 'dua@x.co' })
    expect(p.body).toMatchObject({ email: 'dua@x.co', email_verified: false })
    expect(sendMail).toHaveBeenCalledTimes(1)
    expect(sendMail.mock.calls[0][0].to).toBe('satu@x.co')
  })

  test('PATCH /me dengan email yang sama tidak mereset', async () => {
    const r = await register({ email: 'budi@contoh.com' })
    await confirm(lastToken())
    sendMail.mockClear()
    const p = await api().patch('/api/v1/me').set(auth(r.body.token)).send({ email: 'Budi@Contoh.com', name: 'Budi S' })
    expect(p.status).toBe(200)
    expect(p.body.email_verified).toBe(true)
    expect(sendMail).not.toHaveBeenCalled()
  })

  test('email sudah dikonfirmasi akun lain', async () => {
    await register({ email: 'c@x.co' })
    const first = lastToken()
    const secondId = (await register({ email: 'c@x.co' })).body.user.id
    const second = lastToken()
    expect((await confirm(first)).status).toBe(200)
    const r = await confirm(second)
    expect(r.status).toBe(409)
    expect(r.body.error).toEqual({ code: 'EMAIL_TAKEN', message: 'Email ini sudah dipakai akun lain.' })
    const { rows } = await query('select used_at from email_verifications where user_id = $1', [secondId])
    expect(rows).toEqual([{ used_at: null }])
  })

  test('kirim ulang', async () => {
    const r = await register({ email: 'budi@contoh.com' })
    await query(`update email_verifications set created_at = now() - interval '61 seconds'`)
    expect((await resend(r.body.token)).status).toBe(204)
    expect(sendMail).toHaveBeenCalledTimes(2)
    const again = await resend(r.body.token)
    expect(again.status).toBe(429)
    expect(again.body.error).toEqual({ code: 'TOO_MANY_REQUESTS', message: 'Tunggu sebentar sebelum mengirim ulang.' })
    expect(Number(again.headers['retry-after'])).toBeGreaterThan(0)
    await query(`update email_verifications set created_at = created_at - interval '61 seconds'`)
    expect((await resend(r.body.token)).status).toBe(204)
    expect((await confirm(lastToken())).status).toBe(200)
  })

  test('kirim ulang tanpa email', async () => {
    const r = await register()
    const x = await resend(r.body.token)
    expect(x.status).toBe(409)
    expect(x.body.error).toEqual({ code: 'NO_EMAIL', message: 'Isi email dulu di Akun saya.' })
  })

  test('kirim ulang saat sudah terkonfirmasi', async () => {
    const r = await register({ email: 'budi@contoh.com' })
    await confirm(lastToken())
    const x = await resend(r.body.token)
    expect(x.status).toBe(409)
    expect(x.body.error).toEqual({ code: 'ALREADY_VERIFIED', message: 'Email sudah dikonfirmasi.' })
  })

  test('kirim ulang butuh login', async () => {
    expect((await api().post('/api/v1/me/email-verification').send()).status).toBe(401)
  })
})
