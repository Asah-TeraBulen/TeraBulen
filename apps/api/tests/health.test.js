import express from 'express'
import request from 'supertest'
import { describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { errorHandler } from '../src/lib/errors.js'
import { pool, query, tx } from '../src/config/db.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

test('health', async () => {
  const r = await request(createApp()).get('/api/v1/health')
  expect(r.status).toBe(200)
  expect(r.body).toEqual({ ok: true })
})

test('route tak dikenal → envelope NOT_FOUND', async () => {
  const r = await request(createApp()).get('/api/v1/nope')
  expect(r.status).toBe(404)
  expect(r.body.error.code).toBe('NOT_FOUND')
})

test('error tak terduga → 500 tanpa stack trace', async () => {
  const app = express()
  app.get('/boom', () => {
    throw new Error('rahasia internal')
  })
  app.use(errorHandler)
  const r = await request(app).get('/boom')
  expect(r.status).toBe(500)
  expect(r.body.error).toEqual({ code: 'SERVER_ERROR', message: 'Terjadi gangguan di server. Coba lagi.' })
})

test('JSON rusak → 422 VALIDATION_ERROR', async () => {
  const r = await request(createApp()).post('/api/v1/health').set('Content-Type', 'application/json').send('{rusak')
  expect(r.status).toBe(422)
  expect(r.body.error.code).toBe('VALIDATION_ERROR')
})

test('CORS hanya untuk WEB_ORIGIN', async () => {
  const ok = await request(createApp()).get('/api/v1/health').set('Origin', 'http://localhost:5173')
  expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173')
  const other = await request(createApp()).get('/api/v1/health').set('Origin', 'https://jahat.example')
  expect(other.headers['access-control-allow-origin']).toBeUndefined()
})

test('helper membuat data dan token', async () => {
  const user = await makeUser({ role: 'owner' })
  const product = await makeProduct({ stock: 0, is_active: false })
  expect(user.phone).toMatch(/^628/)
  expect(product).toMatchObject({ stock: 0, is_active: false })
  expect(tokenFor(user).split('.')).toHaveLength(3)
})

test('tabel dikosongkan lagi sebelum test berikutnya', async () => {
  const { rows } = await query('select (select count(*) from products) + (select count(*) from users) as n')
  expect(rows[0].n).toBe(0)
})

test('validate → 422 dengan field path zod pertama, query di-coerce', async () => {
  const { z } = await import('zod')
  const { validate } = await import('../src/lib/validate.js')
  const app = express()
  app.get('/q', validate(z.object({ limit: z.coerce.number().int().max(50).default(20) }), 'query'), (req, res) => res.json(req.query))
  app.use(errorHandler)
  const bad = await request(app).get('/q?limit=51')
  expect(bad.status).toBe(422)
  expect(bad.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'limit' })
  expect((await request(app).get('/q')).body).toEqual({ limit: 20 })
})

test('header keamanan dipasang di semua respons API', async () => {
  const r = await request(createApp()).get('/api/v1/health')
  expect(r.headers).toMatchObject({
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'x-frame-options': 'DENY',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  })
})

test('respons auth dan /me tidak boleh di-cache', async () => {
  expect((await request(createApp()).post('/api/v1/auth/login').send({})).headers['cache-control']).toBe('no-store')
  expect((await request(createApp()).get('/api/v1/me')).headers['cache-control']).toBe('no-store')
  expect((await request(createApp()).get('/api/v1/health')).headers['cache-control']).toBeUndefined()
})

describe('koneksi DB', () => {
  test('error dari koneksi idle tidak mematikan proses', () => {
    expect(() => pool.emit('error', new Error('koneksi putus'))).not.toThrow()
  })

  test('koneksi mati di tengah transaksi: error asli dilempar, query berikutnya tetap jalan', async () => {
    const err = await tx((db) => db.query('select pg_terminate_backend(pg_backend_pid())')).catch((e) => e)
    expect(err.code).toBe('57P01') // admin_shutdown dari koneksi yang dimatikan, bukan error rollback
    expect((await query('select 1 as ok')).rows[0].ok).toBe(1)
  })
})

test('errorHandler memetakan error Postgres 22003 menjadi 422 VALIDATION_ERROR', async () => {
  const app = express()
  app.get('/pg22003', () => {
    const err = new Error('integer out of range')
    err.code = '22003'
    throw err
  })
  app.use(errorHandler)
  const r = await request(app).get('/pg22003')
  expect(r.status).toBe(422)
  expect(r.body.error.code).toBe('VALIDATION_ERROR')
})

test('karakter NUL (\\u0000) ditolak 422 di daftar, login, pencarian produk, admin orders, dan chat', async () => {
  const app = () => request(createApp())
  const owner = await makeUser({ role: 'owner', phone: '6281288888888' })
  const buyer = await makeUser({ phone: '6281277777777' })

  const reg = await app().post('/api/v1/auth/register').send({ name: 'Siti\u0000', phone: '081234567890', password: 'gudang-beras-7' })
  expect(reg.status).toBe(422)

  const login = await app().post('/api/v1/auth/login').send({ identifier: '0812\u0000', password: 'x' })
  expect(login.status).toBe(422)

  const prod = await app().get('/api/v1/products?q=%00')
  expect(prod.status).toBe(422)

  const adm = await app().get('/api/v1/admin/orders?q=%00').set('Authorization', `Bearer ${tokenFor(owner)}`)
  expect(adm.status).toBe(422)

  const chat = await app().post('/api/v1/chat/messages').set('Authorization', `Bearer ${tokenFor(buyer)}`).send({ text: 'hai\u0000' })
  expect(chat.status).toBe(422)
})

test('WEB_ORIGIN menghapus garis miring di akhir', async () => {
  vi.stubEnv('WEB_ORIGIN', 'https://x.app/')
  vi.resetModules()
  try {
    const { env } = await import('../src/config/env.js')
    expect(env.WEB_ORIGIN).toBe('https://x.app')
  } finally {
    vi.unstubAllEnvs()
    vi.resetModules()
  }
})
