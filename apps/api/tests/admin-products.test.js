import request from 'supertest'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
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
      .send({ stock: 20 })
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
})
