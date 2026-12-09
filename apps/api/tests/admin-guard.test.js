import request from 'supertest'
import { describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import { LIMITS } from '../src/lib/loginLimiter.js'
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
  test(`${LIMITS.pair.max} kali gagal → 429 dengan Retry-After, walau kata sandi berikutnya benar`, async () => {
    await register()
    for (let i = 0; i < LIMITS.pair.max; i++) expect((await login('081234567890', 'salah12345')).status).toBe(401)
    const r = await login('6281234567890', 'gudang-beras-7') // format nomor lain tetap terhitung sama
    expect(r.status).toBe(429)
    expect(r.body.error.code).toBe('TOO_MANY_ATTEMPTS')
    expect(Number(r.headers['retry-after'])).toBeGreaterThan(0)
  })

  test('IP lain dengan nomor yang sama tetap bisa masuk', async () => {
    await register()
    for (let i = 0; i < LIMITS.pair.max; i++) await login('081234567890', 'salah12345', '1.1.1.1')
    expect((await login('081234567890', 'gudang-beras-7', '1.1.1.1')).status).toBe(429)
    expect((await login('081234567890', 'gudang-beras-7', '2.2.2.2')).status).toBe(200)
  })

  test('di belakang 2 proxy (Vercel → Render), IP pembeli diambil dari hop kedua, bukan IP Vercel', async () => {
    await register()
    env.TRUST_PROXY_HOPS = 2
    try {
      for (let i = 0; i < LIMITS.pair.max; i++) await login('081234567890', 'salah12345', '1.1.1.1, 9.9.9.9')
      expect((await login('081234567890', 'gudang-beras-7', '1.1.1.1, 8.8.8.8')).status).toBe(429)
      expect((await login('081234567890', 'gudang-beras-7', '2.2.2.2, 9.9.9.9')).status).toBe(200)
    } finally {
      env.TRUST_PROXY_HOPS = 1
    }
  })

  test('lewat Vercel (x-proxy-secret cocok) IP diambil dari x-vercel-forwarded-for; rahasia salah tidak dipercaya', async () => {
    await register()
    env.PROXY_SECRET = 'r'.repeat(32)
    const viaVercel = (secret, ip) =>
      request(createApp()).post('/api/v1/auth/login').set('x-proxy-secret', secret).set('x-vercel-forwarded-for', ip)
        .set('X-Forwarded-For', '9.9.9.9')
    try {
      for (let i = 0; i < LIMITS.pair.max; i++) {
        await viaVercel(env.PROXY_SECRET, '1.1.1.1').send({ identifier: '081234567890', password: 'salah12345' })
      }
      const ok = { identifier: '081234567890', password: 'gudang-beras-7' }
      expect((await viaVercel(env.PROXY_SECRET, '1.1.1.1').send(ok)).status).toBe(429)
      expect((await viaVercel(env.PROXY_SECRET, '2.2.2.2').send(ok)).status).toBe(200)
      // Rahasia salah: header IP Vercel diabaikan, kunci memakai req.ip (9.9.9.9) yang belum pernah gagal.
      for (let i = 0; i < LIMITS.pair.max; i++) {
        await viaVercel('x'.repeat(32), '1.1.1.1').send({ identifier: '081234567890', password: 'salah12345' })
      }
      expect((await login('081234567890', 'gudang-beras-7', '9.9.9.9')).status).toBe(429)
    } finally {
      delete env.PROXY_SECRET
    }
  }, 30_000)

  test('login berhasil menghapus hitungan gagal', async () => {
    await register()
    for (let i = 0; i < LIMITS.pair.max - 1; i++) await login('081234567890', 'salah12345')
    expect((await login('081234567890', 'gudang-beras-7')).status).toBe(200)
    for (let i = 0; i < LIMITS.pair.max - 1; i++) await login('081234567890', 'salah12345')
    expect((await login('081234567890', 'gudang-beras-7')).status).toBe(200)
  })

  test('kunci terbuka lagi setelah jendela waktu lewat', async () => {
    await register()
    for (let i = 0; i < LIMITS.pair.max; i++) await login('081234567890', 'salah12345', '1.1.1.1')
    expect((await login('081234567890', 'gudang-beras-7', '1.1.1.1')).status).toBe(429)
    await query(`update login_attempts set reset_at = now() - interval '1 second'`)
    expect((await login('081234567890', 'gudang-beras-7', '1.1.1.1')).status).toBe(200)
  })

  test('hitungan disimpan di database, jadi berlaku juga di instance server lain', async () => {
    await register()
    for (let i = 0; i < LIMITS.pair.max; i++) await login('081234567890', 'salah12345', '1.1.1.1')
    const other = request(createApp()).post('/api/v1/auth/login').set('X-Forwarded-For', '1.1.1.1')
    expect((await other.send({ identifier: '081234567890', password: 'gudang-beras-7' })).status).toBe(429)
  })

  test(`${LIMITS.account.max} kali gagal dari banyak IP mengunci akun itu untuk semua IP`, async () => {
    await register()
    for (let i = 0; i < LIMITS.account.max; i++) await login('081234567890', 'salah12345', `10.0.${Math.floor(i / 4)}.${i}`)
    const r = await login('081234567890', 'gudang-beras-7', '9.9.9.9')
    expect(r.status).toBe(429)
    expect(Number(r.headers['retry-after'])).toBeGreaterThan(LIMITS.pair.windowMs / 1000)
    expect((await login('089999999999', 'apa-saja-123', '9.9.9.9')).status).toBe(401) // akun lain tidak ikut terkunci
  }, 60_000) // ±0,4 dtk per login
})
