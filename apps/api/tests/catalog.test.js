import request from 'supertest'
import { describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { likePattern, query } from '../src/config/db.js'
import { isOpenNow } from '../src/controllers/catalog.js'
import { makeCategory, makeProduct, makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const everyDay = Array.from({ length: 7 }, (_, day) => ({ day, open: '07:00', close: '18:00', closed: false }))

async function seedStore() {
  await query(
    `insert into store (id, name, address, lat, lng, whatsapp, opening_hours, qris_image_url, qris_merchant_name)
     values (1, 'Toko', 'Jl. Test', -6.9, 107.7, '628100', $1, '/qris.png', 'TOKO')`,
    [JSON.stringify(everyDay)],
  )
}

describe('GET /store', () => {
  test('info toko + aturan ongkir dari contract', async () => {
    await seedStore()
    const r = await api().get('/api/v1/store')
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({
      name: 'Toko',
      whatsapp: '628100',
      opening_hours: everyDay,
      qris_image_url: '/qris.png',
      hero_image_url: null,
      delivery_radius_km: 5,
      free_shipping_min: 50000,
      shipping_fee: 10000,
      payment_window_minutes: 60,
    })
    expect(typeof r.body.is_open_now).toBe('boolean')
    expect(r.body).not.toHaveProperty('tagline')
  })

  test('is_open_now memakai jam WIB, bukan jam server', () => {
    // 2026-11-30 Senin. 00:30 UTC = 07:30 WIB (buka); 11:00 UTC = 18:00 WIB (tutup).
    expect(isOpenNow(everyDay, new Date('2026-11-30T00:30:00Z'))).toBe(true)
    expect(isOpenNow(everyDay, new Date('2026-11-29T23:59:00Z'))).toBe(false)
    expect(isOpenNow(everyDay, new Date('2026-11-30T11:00:00Z'))).toBe(false)
    const mondayClosed = everyDay.map((h) => (h.day === 1 ? { ...h, closed: true } : h))
    expect(isOpenNow(mondayClosed, new Date('2026-11-30T03:00:00Z'))).toBe(false)
  })
})

test('GET /categories menghitung produk aktif saja', async () => {
  const c = await makeCategory({ code: 'MKN', name: 'Makanan' })
  await makeCategory({ code: 'RKK', name: 'Rokok' })
  await makeProduct({ category_id: c.id })
  await makeProduct({ category_id: c.id, is_active: false })
  const r = await api().get('/api/v1/categories')
  expect(r.body).toEqual([
    { id: c.id, code: 'MKN', name: 'Makanan', product_count: 1 },
    { id: c.id + 1, code: 'RKK', name: 'Rokok', product_count: 0 },
  ])
})

describe('GET /products', () => {
  test('tamu: harga eceran, tanpa wholesale_price, produk nonaktif disembunyikan', async () => {
    const p = await makeProduct({ name: 'Indomie', retail_price: 3000, wholesale_price: 2700, stock: 5, image_url: '/products/P.webp' })
    await makeProduct({ is_active: false })
    const r = await api().get('/api/v1/products')
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ page: 1, limit: 20, total: 1 })
    expect(r.body.items[0]).toEqual({
      id: p.id,
      code: p.code,
      name: 'Indomie',
      unit: 'PCS',
      unit_label: 'pcs',
      price: 3000,
      price_tier: 'retail',
      retail_price: 3000,
      stock: 5,
      low_stock_threshold: 10,
      stock_status: 'low',
      category_id: p.category_id,
      category_name: expect.any(String),
      image_url: '/products/P.webp',
    })
  })

  test('akun warung dapat harga warung; pemilik melihat wholesale_price tapi harga eceran', async () => {
    await makeProduct({ retail_price: 3000, wholesale_price: 2700 })
    const warung = await makeUser({ price_tier: 'wholesale' })
    const owner = await makeUser({ role: 'owner' })
    const w = (await api().get('/api/v1/products').set('Authorization', `Bearer ${tokenFor(warung)}`)).body.items[0]
    expect(w).toMatchObject({ price: 2700, price_tier: 'wholesale', wholesale_price: 2700 })
    const o = (await api().get('/api/v1/products').set('Authorization', `Bearer ${tokenFor(owner)}`)).body.items[0]
    expect(o).toMatchObject({ price: 3000, price_tier: 'retail', wholesale_price: 2700 })
  })

  test('token rusak diperlakukan sebagai tamu', async () => {
    await makeProduct()
    const r = await api().get('/api/v1/products').set('Authorization', 'Bearer bukan.token.sah')
    expect(r.status).toBe(200)
    expect(r.body.items[0]).not.toHaveProperty('wholesale_price')
  })

  test('filter q, category, available', async () => {
    const minuman = await makeCategory()
    await makeProduct({ name: 'Teh Pucuk', ipos_name: 'TEH PUCUK', category_id: minuman.id, stock: 0 })
    await makeProduct({ name: 'Teh Gelas', ipos_name: 'TEH GELAS', category_id: minuman.id })
    await makeProduct({ name: 'Indomie 100%', ipos_name: 'INDOMIE' })
    const names = async (qs) => (await api().get(`/api/v1/products?${qs}`)).body.items.map((p) => p.name).sort()
    expect(await names('q=teh')).toEqual(['Teh Gelas', 'Teh Pucuk'])
    expect(await names(`q=${encodeURIComponent('%')}`)).toEqual(['Indomie 100%'])
    expect(await names(`category=${minuman.id}&available=true`)).toEqual(['Teh Gelas'])
    expect(await names(`category=${minuman.id}&available=false`)).toEqual(['Teh Gelas', 'Teh Pucuk'])
  })

  test('urutan dan paging', async () => {
    await makeProduct({ name: 'B', retail_price: 2000, ipos_sold_total: 5 })
    await makeProduct({ name: 'A', retail_price: 3000, ipos_sold_total: 50 })
    await makeProduct({ name: 'C', retail_price: 1000, ipos_sold_total: 1 })
    const order = async (sort) => (await api().get(`/api/v1/products?sort=${sort}`)).body.items.map((p) => p.name)
    expect(await order('popular')).toEqual(['A', 'B', 'C'])
    expect(await order('name')).toEqual(['A', 'B', 'C'])
    expect(await order('price_asc')).toEqual(['C', 'B', 'A'])
    expect(await order('price_desc')).toEqual(['A', 'B', 'C'])
    const page2 = (await api().get('/api/v1/products?sort=name&limit=2&page=2')).body
    expect(page2).toMatchObject({ page: 2, limit: 2, total: 3 })
    expect(page2.items.map((p) => p.name)).toEqual(['C'])
    expect((await api().get('/api/v1/products?page=9')).body).toMatchObject({ items: [], total: 3 })
  })

  test('parameter salah → 422 dengan field', async () => {
    for (const [qs, field] of [['limit=51', 'limit'], ['sort=acak', 'sort'], ['category=x', 'category'], ['available=ya', 'available']]) {
      const r = await api().get(`/api/v1/products?${qs}`)
      expect(r.status).toBe(422)
      expect(r.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field })
    }
  })
})

describe('GET /products/:id', () => {
  test('detail produk aktif', async () => {
    const p = await makeProduct({ unit: 'RCG', stock: 0 })
    const r = await api().get(`/api/v1/products/${p.id}`)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ id: p.id, unit_label: 'renceng', stock_status: 'out' })
  })

  test('nonaktif atau tidak ada → 404', async () => {
    const p = await makeProduct({ is_active: false })
    expect((await api().get(`/api/v1/products/${p.id}`)).status).toBe(404)
    expect((await api().get('/api/v1/products/999')).body.error.code).toBe('NOT_FOUND')
  })
})

test('GET /analytics/top-products dari riwayat IPOS', async () => {
  await makeProduct({ name: 'A', ipos_sold_total: 10 })
  await makeProduct({ name: 'B', ipos_sold_total: 99 })
  await makeProduct({ name: 'Nol' })
  await makeProduct({ name: 'Nonaktif', ipos_sold_total: 500, is_active: false })
  const r = await api().get('/api/v1/analytics/top-products?limit=5')
  expect(r.status).toBe(200)
  expect(r.body).toMatchObject({ period_days: null, source: 'ipos_history' })
  expect(r.body.items.map((p) => [p.name, p.sold_qty])).toEqual([['B', 99], ['A', 10]])
  expect((await api().get('/api/v1/analytics/top-products?limit=21')).status).toBe(422)
})

test('likePattern meng-escape wildcard ILIKE; kosong → null', () => {
  expect(likePattern('50%_a\\')).toBe('%50\\%\\_a\\\\%')
  expect(likePattern('')).toBeNull()
  expect(likePattern(undefined)).toBeNull()
})
