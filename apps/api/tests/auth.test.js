import jwt from 'jsonwebtoken'
import request from 'supertest'
import { describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { toStoreTime } from '../src/lib/time.js'
import { randomBytes, scryptSync } from 'node:crypto'
import { hashPassword, needsRehash, verifyPassword } from '../src/services/users.js'
import { makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const register = (body) => api().post('/api/v1/auth/register').send({ name: 'Siti', phone: '081234567890', password: 'gudang-beras-7', ...body })
const login = (identifier, password) => api().post('/api/v1/auth/login').send({ identifier, password })
const ISO_WIB = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+07:00$/

test('toStoreTime menulis jam WIB dengan offset +07:00', () => {
  expect(toStoreTime('2026-11-30T17:30:00Z')).toBe('2026-12-01T00:30:00+07:00')
  expect(toStoreTime(null)).toBeNull()
})

test('hash kata sandi: scrypt dengan salt, cocok hanya untuk kata sandi yang benar', async () => {
  const a = await hashPassword('gudang-beras-7')
  expect(a).toMatch(/^scrypt\$/)
  expect(a).not.toBe(await hashPassword('gudang-beras-7'))
  expect(await verifyPassword('gudang-beras-7', a)).toBe(true)
  expect(await verifyPassword('rahasia124', a)).toBe(false)
  expect(await verifyPassword('apa saja', 'belum-dipakai')).toBe(false)
})

test('hash baru menyimpan parameter scrypt OWASP; format lama perlu rehash', async () => {
  const h = await hashPassword('gudang-beras-cipadung')
  expect(h).toMatch(/^scrypt\$N=16384,r=8,p=5\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
  expect(needsRehash(h)).toBe(false)
  expect(needsRehash(legacyHash('apa saja'))).toBe(true)
  expect(await verifyPassword('apa saja', legacyHash('apa saja'))).toBe(true)
})

// Format sebelum 08-12-2026: scrypt$salt$hash dengan parameter bawaan Node (N=16384, r=8, p=1).
function legacyHash(password) {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`
}

describe('POST /auth/register', () => {
  test('akun eceran baru, HP disimpan 62xxx, langsung dapat access token 15 menit', async () => {
    const r = await register({ phone: '+6281234567890' })
    expect(r.status).toBe(201)
    expect(r.body.user).toMatchObject({
      name: 'Siti',
      shop_name: null,
      phone: '6281234567890',
      role: 'customer',
      price_tier: 'retail',
      wholesale_status: 'none',
      wholesale_application: null,
    })
    expect(r.body.user.created_at).toMatch(ISO_WIB)
    expect(r.body.expires_at).toMatch(ISO_WIB)
    const { sub, role, exp, iat } = jwt.decode(r.body.token)
    expect({ sub, role }).toEqual({ sub: String(r.body.user.id), role: 'customer' })
    expect(exp - iat).toBe(15 * 60)
    const { rows } = await query('select password_hash from users')
    expect(rows[0].password_hash).not.toContain('gudang-beras-7')
  })

  test('shop_name diisi → pengajuan warung pending + notifikasi pemilik, harga tetap eceran', async () => {
    const r = await register({ shop_name: 'Warung Bu Siti', shop_address: 'Jl. Manisi 1' })
    expect(r.body.user).toMatchObject({ shop_name: 'Warung Bu Siti', price_tier: 'retail', wholesale_status: 'pending' })
    expect(r.body.user.wholesale_application).toMatchObject({
      status: 'pending',
      shop_name: 'Warung Bu Siti',
      shop_address: 'Jl. Manisi 1',
      decided_at: null,
    })
    const n = await query('select type, application_id from notifications')
    expect(n.rows).toEqual([{ type: 'wholesale_application', application_id: r.body.user.wholesale_application.id }])
  })

  test.each([
    ['password', 'terlalu umum'],
    ['Bismillah123', 'terlalu umum'],
    ['12345678', 'terlalu umum'],
    ['x81234567890', 'nomor HP'],
    ['aku567890!', 'nomor HP'],
    ['Siti Aminah', 'nama Anda'],
  ])('kata sandi lemah %s → 422 WEAK_PASSWORD, akun tidak dibuat', async (password, part) => {
    const r = await register({ name: 'Siti Aminah', password })
    expect(r.status).toBe(422)
    expect(r.body.error).toMatchObject({ code: 'WEAK_PASSWORD', field: 'password' })
    expect(r.body.error.message).toContain(part)
    expect((await query('select count(*)::int as n from users')).rows[0].n).toBe(0)
  })

  test('shop_name kosong tidak membuat pengajuan', async () => {
    const r = await register({ shop_name: '  ', shop_address: '' })
    expect(r.body.user).toMatchObject({ shop_name: null, wholesale_status: 'none' })
  })

  test('nomor sudah terdaftar (format lain) → 409 PHONE_TAKEN, tanpa sisa data', async () => {
    await register({ phone: '081234567890' })
    const r = await register({ phone: '6281234567890', shop_name: 'Warung' })
    expect(r.status).toBe(409)
    expect(r.body.error).toMatchObject({ code: 'PHONE_TAKEN', field: 'phone' })
    const { rows } = await query('select (select count(*) from users) u, (select count(*) from wholesale_applications) w')
    expect(rows[0]).toEqual({ u: 1, w: 0 })
  })

  test('validasi → 422 dengan field', async () => {
    for (const [body, field] of [
      [{ phone: '0212345678' }, 'phone'],
      [{ password: 'pendek' }, 'password'],
      [{ name: ' ' }, 'name'],
    ]) {
      const r = await register(body)
      expect(r.status).toBe(422)
      expect(r.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field })
    }
  })
})

describe('POST /auth/login', () => {
  test('benar → token; format nomor bebas (0/62/+62)', async () => {
    await register({})
    for (const phone of ['081234567890', '6281234567890', '+6281234567890']) {
      const r = await login(phone, 'gudang-beras-7')
      expect(r.status).toBe(200)
      expect(r.body.user.phone).toBe('6281234567890')
      expect(r.body.token).toBeTruthy()
    }
  })

  test('kata sandi salah atau nomor tak terdaftar → 401 dengan pesan yang sama', async () => {
    await register({})
    const wrong = await login('081234567890', 'salah12345')
    const unknown = await login('089999999999', 'gudang-beras-7')
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(wrong.body).toEqual(unknown.body)
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  test('akun dengan hash format lama tetap bisa masuk, lalu hash diganti ke format baru', async () => {
    const user = await makeUser({ phone: '6281299990000' })
    await query('update users set password_hash = $1 where id = $2', [legacyHash('gudang-beras-cipadung'), user.id])
    expect((await login('081299990000', 'gudang-beras-cipadung')).status).toBe(200)
    const { rows } = await query('select password_hash from users where id = $1', [user.id])
    expect(rows[0].password_hash).toMatch(/^scrypt\$N=16384,r=8,p=5\$/)
    expect((await login('081299990000', 'gudang-beras-cipadung')).status).toBe(200)
  })

  describe('dengan email', () => {
    const MSG = 'Nomor HP/email atau kata sandi salah.'
    const confirm = () => query(`update users set email_verified_at = now() where email = 'budi@contoh.com'`)

    test('email terkonfirmasi (huruf besar pun) → 200', async () => {
      await register({ email: 'budi@contoh.com' })
      await confirm()
      const r = await login('Budi@Contoh.com', 'gudang-beras-7')
      expect(r.status).toBe(200)
      expect(r.body.user.phone).toBe('6281234567890')
    })

    test('email belum dikonfirmasi ditolak', async () => {
      await register({ email: 'budi@contoh.com' })
      const r = await login('budi@contoh.com', 'gudang-beras-7')
      expect(r.status).toBe(401)
      expect(r.body.error.message).toBe(MSG)
    })

    test('kata sandi salah lewat email → 401 pesan sama', async () => {
      await register({ email: 'budi@contoh.com' })
      await confirm()
      const r = await login('budi@contoh.com', 'salah12345')
      expect(r.status).toBe(401)
      expect(r.body.error.message).toBe(MSG)
    })

    test('batas percobaan berlaku untuk email', async () => {
      await register({ email: 'budi@contoh.com' })
      await confirm()
      for (let i = 0; i < 5; i++) expect((await login('budi@contoh.com', 'salah12345')).status).toBe(401)
      expect((await login('BUDI@contoh.com', 'gudang-beras-7')).status).toBe(429)
    })
  })

  test('field kosong → 422', async () => {
    const r = await api().post('/api/v1/auth/login').send({ identifier: '081234567890' })
    expect(r.status).toBe(422)
    expect(r.body.error.field).toBe('password')
  })
})

describe('/me', () => {
  test('tanpa token, token rusak, atau kedaluwarsa → 401 UNAUTHORIZED', async () => {
    const user = await makeUser()
    const expired = jwt.sign({ sub: String(user.id), role: 'customer', exp: Math.floor(Date.now() / 1000) - 10 }, 'test-secret-yang-cukup-panjang')
    const forged = jwt.sign({ sub: String(user.id), role: 'owner' }, 'kunci-lain-yang-bukan-milik-server')
    for (const auth of [undefined, 'Bearer rusak', `Bearer ${expired}`, `Bearer ${forged}`, `Token ${tokenFor(user)}`]) {
      const req = api().get('/api/v1/me')
      const r = await (auth ? req.set('Authorization', auth) : req)
      expect(r.status).toBe(401)
      expect(r.body.error.code).toBe('UNAUTHORIZED')
    }
  })

  test('akun yang sudah dihapus → 401', async () => {
    const user = await makeUser()
    await query('delete from users')
    expect((await api().get('/api/v1/me').set('Authorization', `Bearer ${tokenFor(user)}`)).status).toBe(401)
  })

  test('GET mengembalikan profil dan status warung terbaru', async () => {
    const { body } = await register({ shop_name: 'Warung A' })
    await query(`update wholesale_applications set status = 'rejected', rejection_message = 'Alamat kurang jelas', decided_at = now()`)
    const r = await api().get('/api/v1/me').set('Authorization', `Bearer ${body.token}`)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ id: body.user.id, wholesale_status: 'rejected' })
    expect(r.body.wholesale_application).toMatchObject({ rejection_message: 'Alamat kurang jelas' })
    expect(r.body.wholesale_application.decided_at).toMatch(ISO_WIB)
  })

  test('PATCH mengubah nama dan shop_name; field yang tidak dikirim tetap', async () => {
    const { body } = await register({ shop_name: 'Warung A' })
    const patch = (data) => api().patch('/api/v1/me').set('Authorization', `Bearer ${body.token}`).send(data)
    expect((await patch({ name: 'Siti Aminah' })).body).toMatchObject({ name: 'Siti Aminah', shop_name: 'Warung A' })
    expect((await patch({ shop_name: null })).body).toMatchObject({ name: 'Siti Aminah', shop_name: null })
    expect((await patch({ shop_name: 'Warung B' })).body).toMatchObject({ shop_name: 'Warung B' })
    const bad = await patch({ name: '' })
    expect(bad.status).toBe(422)
    expect(bad.body.error.field).toBe('name')
  })

  test('PATCH tidak bisa mengubah role atau price_tier', async () => {
    const { body } = await register({})
    const r = await api().patch('/api/v1/me').set('Authorization', `Bearer ${body.token}`).send({ role: 'owner', price_tier: 'wholesale' })
    expect(r.body).toMatchObject({ role: 'customer', price_tier: 'retail' })
  })
})

test('token dari login membuka harga warung di katalog setelah akun disetujui', async () => {
  const { body } = await register({})
  await query(`update users set price_tier = 'wholesale'`)
  await query(`insert into categories (code, name) values ('MKN', 'Makanan')`)
  await query(`insert into products (code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock)
               values ('P1', 'Mie', 'MIE', 1, 'PCS', 3000, 2700, 10)`)
  const r = await api().get('/api/v1/products').set('Authorization', `Bearer ${body.token}`)
  expect(r.body.items[0]).toMatchObject({ price: 2700, price_tier: 'wholesale' })
})

describe('sesi: refresh token di cookie', () => {
  const cookieOf = (r) => r.headers['set-cookie']?.find((c) => c.startsWith('tb_refresh='))
  const valueOf = (cookie) => cookie.split(';')[0]
  const refresh = (cookie) => {
    const req = api().post('/api/v1/auth/refresh')
    return cookie ? req.set('Cookie', cookie) : req
  }

  test('login memasang cookie HttpOnly SameSite=Strict di path /api/v1/auth, berlaku 30 hari; DB hanya menyimpan hash', async () => {
    await register({})
    const r = await login('081234567890', 'gudang-beras-7')
    const cookie = cookieOf(r)
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/SameSite=Strict/)
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/)
    const days = (new Date(cookie.match(/Expires=([^;]+)/)[1]) - Date.now()) / 86400000
    expect(days).toBeGreaterThan(29.9)
    expect(days).toBeLessThanOrEqual(30)
    const raw = valueOf(cookie).split('=')[1]
    const { rows } = await query('select token_hash from refresh_tokens')
    expect(rows).toHaveLength(2) // register + login
    expect(rows.map((t) => t.token_hash)).not.toContain(raw)
  })

  test('refresh → access token + user baru, cookie diputar, token lama ditolak', async () => {
    const first = cookieOf(await register({}))
    const r = await refresh(valueOf(first))
    expect(r.status).toBe(200)
    expect(r.body.user.phone).toBe('6281234567890')
    expect((await api().get('/api/v1/me').set('Authorization', `Bearer ${r.body.token}`)).status).toBe(200)
    const second = cookieOf(r)
    expect(valueOf(second)).not.toBe(valueOf(first))
    // Masa sesi tidak bertambah karena refresh.
    expect(second.match(/Expires=([^;]+)/)[1]).toBe(first.match(/Expires=([^;]+)/)[1])
    expect((await refresh(valueOf(second))).status).toBe(200)
  })

  test('token lama dipakai ulang lewat masa tenggang 15 detik → seluruh sesi login itu dicabut, sesi lain tetap', async () => {
    const first = valueOf(cookieOf(await register({})))
    const other = valueOf(cookieOf(await login('081234567890', 'gudang-beras-7')))
    const second = valueOf(cookieOf(await refresh(first)))
    await query(`update refresh_tokens set revoked_at = now() - interval '20 seconds' where revoked_at is not null`)
    const reuse = await refresh(first)
    expect(reuse.status).toBe(401)
    expect(reuse.body.error.code).toBe('REFRESH_INVALID')
    expect(cookieOf(reuse)).toMatch(/Expires=Thu, 01 Jan 1970/)
    expect((await refresh(second)).status).toBe(401)
    expect((await refresh(other)).status).toBe(200)
  })

  test('refresh bersamaan dalam masa tenggang 15 detik tidak mencabut sesi', async () => {
    const first = valueOf(cookieOf(await register({})))
    const secondRes = await refresh(first)
    expect(secondRes.status).toBe(200)
    const graceRes = await refresh(first)
    expect(graceRes.status).toBe(200)
    const graceCookie = valueOf(cookieOf(graceRes))
    expect(graceCookie).toBeTruthy()
    expect((await refresh(graceCookie)).status).toBe(200)
  })

  test('tanpa cookie, cookie asal, atau sesi lewat 30 hari → 401 REFRESH_INVALID', async () => {
    const cookie = valueOf(cookieOf(await register({})))
    expect((await refresh()).body.error.code).toBe('REFRESH_INVALID')
    expect((await refresh('tb_refresh=asal')).status).toBe(401)
    await query(`update refresh_tokens set session_expires_at = now() - interval '1 second'`)
    expect((await refresh(cookie)).status).toBe(401)
  })

  test('login sesekali menghapus sesi dan tautan konfirmasi yang habis lebih dari sehari', async () => {
    await register({})
    const user = (await query('select id from users')).rows[0]
    await query(`update refresh_tokens set session_expires_at = now() - interval '2 days'`)
    await query(
      `insert into email_verifications (user_id, email, token_hash, expires_at) values
         ($1, 'lama@contoh.com', 'lama', now() - interval '2 days'), ($1, 'baru@contoh.com', 'baru', now() + interval '1 hour')`,
      [user.id],
    )
    vi.spyOn(Math, 'random').mockReturnValue(0)
    try {
      await login('081234567890', 'gudang-beras-7')
    } finally {
      vi.restoreAllMocks()
    }
    expect((await query('select count(*)::int n from refresh_tokens')).rows[0].n).toBe(1)
    expect((await query('select token_hash from email_verifications')).rows.map((r) => r.token_hash)).toEqual(['baru'])
  })

  test('logout mencabut sesi dan menghapus cookie; tanpa cookie tetap 204', async () => {
    const cookie = valueOf(cookieOf(await register({})))
    const r = await api().post('/api/v1/auth/logout').set('Cookie', cookie)
    expect(r.status).toBe(204)
    expect(cookieOf(r)).toMatch(/Expires=Thu, 01 Jan 1970/)
    expect((await refresh(cookie)).status).toBe(401)
    expect((await api().post('/api/v1/auth/logout')).status).toBe(204)
  })

  test('token dengan algoritma none ditolak', async () => {
    const user = await makeUser()
    const none = jwt.sign({ sub: String(user.id), role: 'customer' }, null, { algorithm: 'none' })
    expect((await api().get('/api/v1/me').set('Authorization', `Bearer ${none}`)).status).toBe(401)
  })
})

describe('email pembeli', () => {
  test('daftar dengan email menyimpan email huruf kecil', async () => {
    const r = await register({ email: ' Budi@Contoh.COM ' })
    expect(r.status).toBe(201)
    expect(r.body.user.email).toBe('budi@contoh.com')
  })

  test('daftar tanpa email atau email kosong → null', async () => {
    expect((await register({})).body.user.email).toBeNull()
    expect((await register({ phone: '081234567891', email: '' })).body.user.email).toBeNull()
  })

  test('email tidak valid ditolak', async () => {
    const r = await register({ email: 'bukan-email' })
    expect(r.status).toBe(422)
    expect(r.body.error.code).toBe('VALIDATION_ERROR')
    expect(r.body.error.field).toBe('email')
  })

  test('PATCH /me mengganti dan menghapus email', async () => {
    const user = await makeUser()
    const patch = (body) => api().patch('/api/v1/me').set('Authorization', `Bearer ${tokenFor(user)}`).send(body)
    expect((await patch({ email: 'a@b.co' })).body.email).toBe('a@b.co')
    expect((await patch({ email: null })).body.email).toBeNull()
    await patch({ email: 'a@b.co' })
    expect((await patch({ name: 'X' })).body.email).toBe('a@b.co')
  })
})
