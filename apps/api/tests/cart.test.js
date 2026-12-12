import request from 'supertest'
import { describe, expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { distanceKm } from '../src/lib/geo.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const validateCart = (items, user) => {
  const req = api().post('/api/v1/cart/validate').send({ items })
  return user ? req.set('Authorization', `Bearer ${tokenFor(user)}`) : req
}

describe('POST /cart/validate', () => {
  test('product_id di luar jangkauan atau berupa string → 422 di /cart/validate dan /orders', async () => {
    const user = await makeUser()
    const huge = { items: [{ product_id: 1e20, qty: 1 }] }
    const v = await validateCart(huge.items)
    expect(v.status).toBe(422)
    expect(v.body.error.field).toBe('items.0.product_id')
    const o = await api()
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${tokenFor(user)}`)
      .send({ ...huge, fulfillment: 'pickup', recipient_name: 'Siti', recipient_phone: '081234567890' })
    expect(o.status).toBe(422)
    expect((await validateCart([{ product_id: '5', qty: 1 }])).status).toBe(422)
  })

  test('harga eceran untuk tamu, subtotal dan sisa menuju gratis ongkir', async () => {
    const p = await makeProduct({ retail_price: 5000, wholesale_price: 4500 })
    const r = await validateCart([{ product_id: p.id, qty: 3 }])
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ price_tier: 'retail', adjusted: [], subtotal: 15000, free_shipping_min: 50000, amount_to_free_shipping: 35000 })
    expect(r.body.items[0]).toMatchObject({ qty: 3, subtotal: 15000, product: { id: p.id, price: 5000 } })
    expect(r.body.items[0].product.wholesale_price).toBeUndefined()
  })

  test('akun warung dapat harga warung; harga lama di keranjang dilaporkan price_changed', async () => {
    const p = await makeProduct({ retail_price: 5000, wholesale_price: 4500 })
    const r = await validateCart([{ product_id: p.id, qty: 20, price: 5000 }], await makeUser({ price_tier: 'wholesale' }))
    expect(r.body).toMatchObject({ price_tier: 'wholesale', subtotal: 90000, amount_to_free_shipping: 0 })
    expect(r.body.adjusted).toEqual([
      { product_id: p.id, name: p.name, requested_qty: 20, new_qty: 20, reason: 'price_changed', old_price: 5000, new_price: 4500 },
    ])
  })

  test('stok kurang dipotong, stok habis dan produk hilang/disembunyikan dikeluarkan', async () => {
    const low = await makeProduct({ stock: 2 })
    const out = await makeProduct({ stock: 0 })
    const hidden = await makeProduct({ is_active: false })
    const r = await validateCart([
      { product_id: low.id, qty: 3 },
      { product_id: low.id, qty: 2 }, // baris ganda digabung jadi 5
      { product_id: out.id, qty: 1 },
      { product_id: hidden.id, qty: 1 },
      { product_id: 999999, qty: 1 },
    ])
    expect(r.body.items.map((i) => [i.product.id, i.qty])).toEqual([[low.id, 2]])
    expect(r.body.adjusted.map(({ product_id, requested_qty, new_qty, reason }) => [product_id, requested_qty, new_qty, reason])).toEqual([
      [low.id, 5, 2, 'stock_reduced'],
      [out.id, 1, 0, 'out_of_stock'],
      [hidden.id, 1, 0, 'product_removed'],
      [999999, 1, 0, 'product_removed'],
    ])
    const { rows } = await query('select stock from products where id = $1', [low.id])
    expect(rows[0].stock).toBe(2) // stok tidak dipotong
  })

  test('keranjang kosong boleh; qty 0 → 422', async () => {
    expect((await validateCart([])).body).toMatchObject({ items: [], subtotal: 0 })
    const r = await validateCart([{ product_id: 1, qty: 0 }])
    expect(r.status).toBe(422)
    expect(r.body.error.field).toBe('items.0.qty')
  })
})

describe('POST /delivery/check', () => {
  const STORE = { lat: -6.9, lng: 107.7 }
  const check = (body, user) => {
    const req = api().post('/api/v1/delivery/check').send(body)
    return user ? req.set('Authorization', `Bearer ${tokenFor(user)}`) : req
  }
  const seedStore = () =>
    query(`insert into store (id, name, address, lat, lng, whatsapp, opening_hours) values (1, 'Toko', 'Jl. Test', $1, $2, '628100', '[]')`, [STORE.lat, STORE.lng])

  test('haversine: 0,01° lintang ≈ 1,11 km', () => {
    expect(distanceKm(STORE, { lat: -6.91, lng: 107.7 })).toBe(1.11)
  })

  test('dalam radius: ongkir 10.000 di bawah 50.000, gratis mulai 50.000', async () => {
    await seedStore()
    const user = await makeUser()
    const paid = await check({ lat: -6.91, lng: 107.7, subtotal: 49999 }, user)
    expect(paid.body).toEqual({ distance_km: 1.11, deliverable: true, radius_km: 5, shipping_fee: 10000, free_shipping: false })
    const free = await check({ lat: -6.91, lng: 107.7, subtotal: 50000 }, user)
    expect(free.body).toMatchObject({ shipping_fee: 0, free_shipping: true })
  })

  test('lebih dari 5 km → deliverable false', async () => {
    await seedStore()
    const r = await check({ lat: -6.95, lng: 107.7, subtotal: 10000 }, await makeUser())
    expect(r.body).toMatchObject({ distance_km: 5.56, deliverable: false })
  })

  test('toko belum diisi → 404 NOT_FOUND', async () => {
    const r = await check({ lat: -6.9, lng: 107.7, subtotal: 0 }, await makeUser())
    expect(r.status).toBe(404)
    expect(r.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Data toko belum diisi.' })
  })

  test('tamu → 401; koordinat salah → 422', async () => {
    expect((await check({ lat: -6.9, lng: 107.7, subtotal: 0 })).status).toBe(401)
    const r = await check({ lat: 100, lng: 107.7, subtotal: 0 }, await makeUser())
    expect(r.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'lat' })
  })
})
