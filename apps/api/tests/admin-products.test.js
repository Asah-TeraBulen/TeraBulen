import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { deleteObject } from '../src/lib/storage.js'
import { makeCategory, makeProduct, makeUser, tokenFor } from './helpers.js'

vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadObject: vi.fn(async () => {}),
  deleteObject: vi.fn(async () => {}),
  publicUrl: vi.fn((bucket, path) => `https://storage.test/public/${bucket}/${path}`),
}))

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const WEBP = Buffer.from([...Buffer.from('RIFF'), 4, 0, 0, 0, ...Buffer.from('WEBPVP8 ')])

let owner, category
beforeEach(async () => {
  owner = await makeUser({ role: 'owner', phone: '6281299999999' })
  category = await makeCategory({ code: 'MKN', name: 'Makanan' })
})

describe('CRUD /admin/products', () => {
  test('tambah, ubah sebagian (PATCH tidak menimpa is_active/threshold), hapus (soft delete), dan upload foto', async () => {
    const created = await api()
      .post('/api/v1/admin/products')
      .set(as(owner))
      .send({
        code: 'SEMB01',
        name: 'Gula Pasir 1kg',
        category_id: category.id,
        unit: 'BKS',
        retail_price: 17000,
        wholesale_price: 16000,
        stock: 5,
        low_stock_threshold: 4,
        is_active: false,
      })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ code: 'SEMB01', is_active: false, low_stock_threshold: 4, wholesale_price: 16000 })

    const patched = await api()
      .patch(`/api/v1/admin/products/${created.body.id}`)
      .set(as(owner))
      .send({ stock: 20, expected_stock: 5 })
    expect(patched.status).toBe(200)
    expect(patched.body).toMatchObject({ stock: 20, is_active: false, low_stock_threshold: 4 })

    const img = await api()
      .post(`/api/v1/admin/products/${created.body.id}/image`)
      .set(as(owner))
      .attach('image', PNG, 'gula.png')
    expect(img.status).toBe(200)
    expect(img.body.image_url).toMatch(/^https:\/\/storage\.test\/public\/products\//)

    const del = await api().delete(`/api/v1/admin/products/${created.body.id}`).set(as(owner))
    expect(del.status).toBe(204)
  })

  test('kode duplikat → 409 CODE_TAKEN; harga warung > eceran → 422', async () => {
    await makeProduct({ code: 'DUP1', category_id: category.id })
    const dup = await api()
      .post('/api/v1/admin/products')
      .set(as(owner))
      .send({ code: 'DUP1', name: 'X', category_id: category.id, unit: 'PCS', retail_price: 2000, wholesale_price: 1500, stock: 1 })
    expect(dup.status).toBe(409)
    expect(dup.body.error.code).toBe('CODE_TAKEN')

    const badPrice = await api()
      .post('/api/v1/admin/products')
      .set(as(owner))
      .send({ code: 'NEW1', name: 'X', category_id: category.id, unit: 'PCS', retail_price: 2000, wholesale_price: 2500, stock: 1 })
    expect(badPrice.status).toBe(422)
    expect(badPrice.body.error.field).toBe('wholesale_price')
  })

  test('ganti foto: WebP diterima, foto lama di bucket dihapus, path lokal lama tidak', async () => {
    const old = 'https://storage.test/public/products/products/9/lama.png'
    const p = await makeProduct({ category_id: category.id, image_url: old })
    deleteObject.mockClear()
    const res = await api().post(`/api/v1/admin/products/${p.id}/image`).set(as(owner)).attach('image', WEBP, 'foto.webp')
    expect(res.status).toBe(200)
    expect(res.body.image_url).toMatch(/\.webp$/)
    expect(deleteObject).toHaveBeenCalledWith('products', 'products/9/lama.png')

    const local = await makeProduct({ category_id: category.id, image_url: '/products/X.webp' })
    deleteObject.mockClear()
    expect((await api().post(`/api/v1/admin/products/${local.id}/image`).set(as(owner)).attach('image', PNG, 'a.png')).status).toBe(200)
    expect(deleteObject).not.toHaveBeenCalled()
  })
})

test('reserved_qty hanya menghitung pesanan yang barangnya masih di toko', async () => {
  const p = await makeProduct({ category_id: category.id, stock: 50 })
  const other = await makeProduct({ category_id: category.id, stock: 50 })
  const buyer = await makeUser({ phone: '6281211111111' })
  const order = async (qty, status) => {
    const r = await api()
      .post('/api/v1/orders')
      .set(as(buyer))
      .send({ items: [{ product_id: p.id, qty }], fulfillment: 'pickup', recipient_name: 'B', recipient_phone: '081234567890' })
    expect(r.status).toBe(201)
    if (status) await query('update orders set status = $2 where id = $1', [r.body.id, status])
  }
  await order(2) // awaiting_payment → dihitung
  await order(3, 'ready_for_pickup') // dihitung
  await order(4, 'out_for_delivery') // tidak: barang sudah keluar toko
  await order(5, 'cancelled') // tidak (tes ini hanya mengecek hitungan, stok tidak dilepas)
  const res = await api().get('/api/v1/admin/products').set(as(owner))
  const byId = new Map(res.body.items.map((i) => [i.id, i]))
  expect(byId.get(p.id).reserved_qty).toBe(5)
  expect(byId.get(other.id).reserved_qty).toBe(0)
})

describe('validasi angka besar & konkurensi stok', () => {
  test('angka terlalu besar pada harga, stok, atau batas menipis → 422 dengan field benar', async () => {
    for (const [patch, field] of [
      [{ retail_price: 3_000_000_000 }, 'retail_price'],
      [{ stock: 3_000_000_000 }, 'stock'],
      [{ low_stock_threshold: 3_000_000_000 }, 'low_stock_threshold'],
    ]) {
      const r = await api()
        .post('/api/v1/admin/products')
        .set(as(owner))
        .send({ code: `BIG-${field}`, name: 'X', category_id: category.id, unit: 'PCS', retail_price: 2000, wholesale_price: 1500, stock: 1, ...patch })
      expect(r.status).toBe(422)
      expect(r.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field })
    }
  })

  test('edit stok: stock tanpa expected_stock → 422; stok berubah karena checkout → 409 STOCK_CHANGED', async () => {
    const p = await makeProduct({ category_id: category.id, stock: 10 })
    const noExpected = await api().patch(`/api/v1/admin/products/${p.id}`).set(as(owner)).send({ stock: 12 })
    expect(noExpected.status).toBe(422)
    expect(noExpected.body.error.field).toBe('expected_stock')

    const buyer = await makeUser({ phone: '6281222222222' })
    await api()
      .post('/api/v1/orders')
      .set(as(buyer))
      .send({ items: [{ product_id: p.id, qty: 4 }], fulfillment: 'pickup', recipient_name: 'B', recipient_phone: '081234567890' })

    const conflict = await api()
      .patch(`/api/v1/admin/products/${p.id}`)
      .set(as(owner))
      .send({ stock: 10, expected_stock: 10 })
    expect(conflict.status).toBe(409)
    expect(conflict.body.error).toMatchObject({ code: 'STOCK_CHANGED', field: 'stock', details: { current_stock: 6 } })
    expect((await query('select stock from products where id = $1', [p.id])).rows[0].stock).toBe(6)
  })
})
