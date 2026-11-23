import { describe, expect, test, vi } from 'vitest'
import { formatRupiah, formatPhone, hoursToday, nextOpening } from './format.js'
import { readFilters, toApiQuery } from './catalog.js'
import { api, ApiError } from './api.js'

const hours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: '07:00', close: '18:00', closed: day === 0 }))
const at = (iso) => new Date(iso) // tanggal lokal tanpa zona

describe('format', () => {
  test('rupiah tanpa singkatan', () => {
    expect(formatRupiah(3000)).toBe('Rp 3.000')
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000')
  })
  test('nomor WhatsApp', () => {
    expect(formatPhone('6282118854212')).toBe('0821-1885-4212')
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
