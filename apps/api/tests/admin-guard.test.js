import request from 'supertest'
import { describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { lockedFor, MAX_FAILURES, recordFailure, WINDOW_MS } from '../src/lib/loginLimiter.js'
import { makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const login = (identifier, password, ip) => {
  const req = api().post('/api/v1/auth/login').send({ identifier, password })
  return ip ? req.set('X-Forwarded-For', ip) : req
}
const register = () => api().post('/api/v1/auth/register').send({ name: 'Siti', phone: '081234567890', password: 'gudang-beras-7' })

describe('/admin/* hanya untuk pemilik', () => {
  test('tamu 401, pembeli 403 FORBIDDEN, pemilik lolos ke rute', async () => {
    const customer = await makeUser()
    const owner = await makeUser({ role: 'owner' })
    const get = (user) => {
      const req = api().get('/api/v1/admin/belum-ada')
      return user ? req.set('Authorization', `Bearer ${tokenFor(user)}`) : req
    }
    expect((await get()).body.error.code).toBe('UNAUTHORIZED')
    const forbidden = await get(customer)
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe('FORBIDDEN')
    expect((await get(owner)).status).toBe(404) // lolos guard, rutenya belum dibuat
  })

  test('role dibaca dari database: pemilik yang diturunkan langsung ditolak walau tokennya lama', async () => {
    const owner = await makeUser({ role: 'owner' })
    const token = tokenFor(owner)
    await query(`update users set role = 'customer'`)
    const r = await api().get('/api/v1/admin/belum-ada').set('Authorization', `Bearer ${token}`)
    expect(r.status).toBe(403)
  })
})

describe('batas percobaan login', () => {
  test(`${MAX_FAILURES} kali gagal → 429 dengan Retry-After, walau kata sandi berikutnya benar`, async () => {
    await register()
    for (let i = 0; i < MAX_FAILURES; i++) expect((await login('081234567890', 'salah12345')).status).toBe(401)
    const r = await login('6281234567890', 'gudang-beras-7') // format nomor lain tetap terhitung sama
    expect(r.status).toBe(429)
    expect(r.body.error.code).toBe('TOO_MANY_ATTEMPTS')
    expect(Number(r.headers['retry-after'])).toBeGreaterThan(0)
  })

  test('IP lain dengan nomor yang sama tetap bisa masuk', async () => {
    await register()
    for (let i = 0; i < MAX_FAILURES; i++) await login('081234567890', 'salah12345', '1.1.1.1')
    expect((await login('081234567890', 'gudang-beras-7', '1.1.1.1')).status).toBe(429)
    expect((await login('081234567890', 'gudang-beras-7', '2.2.2.2')).status).toBe(200)
  })

  test('login berhasil menghapus hitungan gagal', async () => {
    await register()
    for (let i = 0; i < MAX_FAILURES - 1; i++) await login('081234567890', 'salah12345')
    expect((await login('081234567890', 'gudang-beras-7')).status).toBe(200)
    for (let i = 0; i < MAX_FAILURES - 1; i++) await login('081234567890', 'salah12345')
    expect((await login('081234567890', 'gudang-beras-7')).status).toBe(200)
  })

  test('kunci terbuka lagi setelah jendela waktu lewat', () => {
    const t = 1_000_000
    for (let i = 0; i < MAX_FAILURES; i++) recordFailure('k', t)
    expect(lockedFor('k', t)).toBe(WINDOW_MS / 1000)
    expect(lockedFor('k', t + WINDOW_MS)).toBe(0)
  })
})
