import { describe, expect, test, vi } from 'vitest'
import { formatRupiah, formatPhone, hoursToday, nextOpening } from './format.js'
import { readFilters, toApiQuery } from './catalog.js'
import { addToCart, shippingFor, updateCartQty } from './cart.js'
import { api, ApiError, refreshSession, setToken } from './api.js'

const hours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: '07:00', close: '18:00', closed: day === 0 }))
const at = (iso) => new Date(iso) // tanggal lokal tanpa zona

describe('format', () => {
  test('rupiah tanpa singkatan', () => {
    expect(formatRupiah(3000)).toBe('Rp 3.000')
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000')
  })
  test('nomor WhatsApp', () => {
    expect(formatPhone('6281234567890')).toBe('0812-3456-7890')
  })
  test('jam buka hari ini', () => {
    expect(hoursToday(hours, at('2026-11-23T10:00'))).toBe('07.00–18.00') // Senin
    expect(hoursToday(hours, at('2026-11-22T10:00'))).toBe(null) // Minggu tutup
  })
  test('buka berikutnya', () => {
    expect(nextOpening(hours, at('2026-11-23T05:00'))).toBe('pukul 07.00')
    expect(nextOpening(hours, at('2026-11-23T19:00'))).toBe('besok pukul 07.00')
    expect(nextOpening(hours, at('2026-11-21T19:00'))).toBe('hari Senin pukul 07.00') // Sabtu malam, Minggu tutup
  })
})

describe('query katalog', () => {
  test('URL → parameter contract', () => {
    const f = readFilters(new URLSearchParams('q=minyak&kategori=3&urut=termurah&tersedia=1'))
    expect(toApiQuery(f)).toBe('q=minyak&category=3&sort=price_asc&available=true')
  })
  test('urutan tak dikenal jatuh ke terlaris', () => {
    expect(toApiQuery(readFilters(new URLSearchParams('urut=acak')))).toBe('sort=popular')
  })
})

describe('api()', () => {
  test('envelope error jadi ApiError', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'Nomor HP tidak valid.', field: 'phone' } }), { status: 422 }))
    const err = await api('/auth/login').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 422, code: 'VALIDATION_ERROR', field: 'phone' })
  })
  test('jaringan putus', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
    await expect(api('/store')).rejects.toMatchObject({ code: 'NETWORK_ERROR', message: 'Tidak bisa terhubung. Periksa koneksi internet.' })
  })
})

describe('sesi', () => {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status })

  test('401 → refresh sekali, ulangi request dengan token baru, cookie ikut dikirim', async () => {
    setToken('lama')
    const calls = []
    vi.stubGlobal('fetch', async (url, init) => {
      calls.push([url, init.headers.Authorization, init.credentials])
      if (url.endsWith('/auth/refresh')) return json({ token: 'baru', user: { id: 1 } })
      return init.headers.Authorization === 'Bearer baru' ? json({ id: 1 }) : json({ error: { code: 'UNAUTHORIZED', message: 'x' } }, 401)
    })
    expect(await api('/me')).toEqual({ id: 1 })
    expect(calls).toEqual([
      ['/api/v1/me', 'Bearer lama', 'include'],
      ['/api/v1/auth/refresh', 'Bearer lama', 'include'],
      ['/api/v1/me', 'Bearer baru', 'include'],
    ])
  })

  test('refresh gagal → token dihapus, error 401 diteruskan', async () => {
    setToken('lama')
    vi.stubGlobal('fetch', async () => json({ error: { code: 'UNAUTHORIZED', message: 'Sesi berakhir.' } }, 401))
    await expect(api('/me')).rejects.toMatchObject({ status: 401 })
    let auth = 'belum'
    vi.stubGlobal('fetch', async (url, init) => { auth = init.headers.Authorization; return json({}) })
    await api('/store')
    expect(auth).toBeUndefined()
  })

  test('refresh bersamaan hanya mengirim satu permintaan', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => { n++; return json({ token: 't', user: {} }) })
    await Promise.all([refreshSession(), refreshSession()])
    expect(n).toBe(1)
  })
})

test('ongkir dari data toko; ambil di toko selalu 0; store belum dimuat → null', () => {
  const store = { free_shipping_min: 50000, shipping_fee: 10000 }
  expect(shippingFor(49999, 'antar', store)).toBe(10000)
  expect(shippingFor(50000, 'antar', store)).toBe(0)
  expect(shippingFor(1000, 'ambil', null)).toBe(0)
  expect(shippingFor(1000, 'antar', null)).toBeNull()
  expect(shippingFor(70000, 'antar', { free_shipping_min: 100000, shipping_fee: 8000 })).toBe(8000)
})

test('jumlah di keranjang tidak melebihi stok', () => {
  const store = {}
  vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } })
  vi.stubGlobal('window', { dispatchEvent: () => {} })
  addToCart({ id: 1, price: 1000, stock: 3 }, 2)
  expect(addToCart({ id: 1, price: 1000, stock: 3 }, 5)[0].qty).toBe(3)
  expect(updateCartQty(1, 1)[0].qty).toBe(3)
  expect(updateCartQty(1, -1)[0].qty).toBe(2)
  vi.unstubAllGlobals()
})
