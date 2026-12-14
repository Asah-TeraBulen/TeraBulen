import { randomUUID } from 'node:crypto'
import { likePattern, query } from '../config/db.js'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'
import { deleteObject, publicUrl, uploadObject } from '../lib/storage.js'
import { ADMIN_PRODUCT_COLUMNS, toAdminProduct } from '../services/products.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan.')

async function findAdminProduct(id, db = { query }) {
  const { rows } = await db.query(
    `select ${ADMIN_PRODUCT_COLUMNS} from products p join categories c on c.id = p.category_id where p.id = $1`,
    [id],
  )
  return rows[0] ? toAdminProduct(rows[0]) : null
}

async function assertCategoryExists(categoryId) {
  const { rows } = await query('select 1 from categories where id = $1', [categoryId])
  if (!rows[0]) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Kategori tidak ditemukan.', 'category_id')
  }
}

export async function listProducts(req, res) {
  const { q, category, low_stock, active, page, limit } = req.query
  const activeClause = active === 'active' ? 'p.is_active' : active === 'hidden' ? 'not p.is_active' : 'true'
  const where = `${activeClause}
    and ($1::text is null or p.name ilike $1 or p.ipos_name ilike $1 or p.code ilike $1)
    and ($2::bigint is null or p.category_id = $2)
    and (not $3 or p.stock <= p.low_stock_threshold)`
  const params = [likePattern(q), category ?? null, low_stock ?? false]
  const [items, count] = await Promise.all([
    query(
      `select ${ADMIN_PRODUCT_COLUMNS} from products p join categories c on c.id = p.category_id
       where ${where} order by p.name, p.id limit $4 offset $5`,
      [...params, limit, (page - 1) * limit],
    ),
    query(`select count(*)::int as total from products p where ${where}`, params),
  ])
  res.json({ items: items.rows.map(toAdminProduct), page, limit, total: count.rows[0].total })
}

export async function createProduct(req, res) {
  const { code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock, low_stock_threshold, is_active } = req.body
  if (wholesale_price > retail_price) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Harga warung tidak boleh lebih tinggi dari harga eceran.', 'wholesale_price')
  }
  await assertCategoryExists(category_id)
  let rows
  try {
    ;({ rows } = await query(
      `insert into products (code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock, low_stock_threshold, is_active)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
      [code, name, ipos_name || name, category_id, unit, retail_price, wholesale_price, stock, low_stock_threshold, is_active],
    ))
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'CODE_TAKEN', 'Kode produk sudah dipakai.', 'code')
    throw err
  }
  res.status(201).json(await findAdminProduct(rows[0].id))
}

export async function updateProduct(req, res) {
  const { id } = req.params
  const existing = await findAdminProduct(id)
  if (!existing) throw notFound()

  const data = req.body
  const retail = data.retail_price ?? existing.retail_price
  const wholesale = data.wholesale_price ?? existing.wholesale_price
  if (wholesale > retail) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Harga warung tidak boleh lebih tinggi dari harga eceran.', 'wholesale_price')
  }
  if (data.category_id !== undefined) await assertCategoryExists(data.category_id)

  const fields = []
  const values = [id]
  const setField = (col, val) => {
    values.push(val)
    fields.push(`${col} = $${values.length}`)
  }

  for (const key of ['code', 'name', 'category_id', 'unit', 'retail_price', 'wholesale_price', 'stock', 'low_stock_threshold', 'is_active']) {
    if (data[key] !== undefined) setField(key, data[key])
  }
  if (data.ipos_name !== undefined) setField('ipos_name', data.ipos_name || data.name || existing.name)

  if (fields.length > 0) {
    fields.push('updated_at = now()')
    const where = ['id = $1']
    if (data.stock !== undefined) {
      values.push(data.expected_stock)
      where.push(`stock = $${values.length}`)
    }
    try {
      const { rowCount } = await query(`update products set ${fields.join(', ')} where ${where.join(' and ')}`, values)
      if (!rowCount) {
        const current = await query('select stock from products where id = $1', [id])
        if (!current.rows[0]) throw notFound()
        throw new AppError(
          409,
          'STOCK_CHANGED',
          'Stok berubah karena ada pesanan baru. Muat ulang lalu coba lagi.',
          'stock',
          { current_stock: current.rows[0].stock },
        )
      }
    } catch (err) {
      if (err.code === '23505') throw new AppError(409, 'CODE_TAKEN', 'Kode produk sudah dipakai.', 'code')
      throw err
    }
  }
  res.json(await findAdminProduct(id))
}

export async function deleteProduct(req, res) {
  const { rowCount } = await query('update products set is_active = false, updated_at = now() where id = $1', [req.params.id])
  if (!rowCount) throw notFound()
  res.sendStatus(204)
}

export async function uploadProductImage(req, res) {
  const { id } = req.params
  const existing = await findAdminProduct(id)
  if (!existing) throw notFound()

  const path = `products/${id}/${randomUUID()}.${req.file.ext}`
  await uploadObject(env.STORAGE_BUCKET_PRODUCTS, path, req.file.bytes, req.file.type)
  const imageUrl = publicUrl(env.STORAGE_BUCKET_PRODUCTS, path)
  try {
    await query('update products set image_url = $2, updated_at = now() where id = $1', [id, imageUrl])
  } catch (err) {
    await deleteObject(env.STORAGE_BUCKET_PRODUCTS, path).catch(() => {})
    throw err
  }
  // Foto lama dihapus dari bucket agar tidak menumpuk; gagal hapus tidak menggagalkan unggahan.
  const bucketPrefix = publicUrl(env.STORAGE_BUCKET_PRODUCTS, '')
  if (existing.image_url?.startsWith(bucketPrefix)) {
    await deleteObject(env.STORAGE_BUCKET_PRODUCTS, existing.image_url.slice(bucketPrefix.length)).catch(() => {})
  }
  res.json(await findAdminProduct(id))
}
