import jwt from 'jsonwebtoken'
import { query } from '../src/config/db.js'
import { env } from '../src/config/env.js'

let seq = 0
const next = () => ++seq

export async function makeUser({ role = 'customer', price_tier = 'retail', phone, name = 'Pembeli Test' } = {}) {
  const n = next()
  const { rows } = await query(
    `insert into users (name, phone, password_hash, role, price_tier) values ($1, $2, $3, $4, $5) returning *`,
    [name, phone ?? `6281200000${String(n).padStart(3, '0')}`, 'belum-dipakai', role, price_tier],
  )
  return rows[0]
}

export async function makeCategory({ code, name } = {}) {
  const n = next()
  const { rows } = await query(`insert into categories (code, name) values ($1, $2) returning *`, [code ?? `C${n}`, name ?? `Kategori ${n}`])
  return rows[0]
}

export async function makeProduct({ category_id, stock = 50, retail_price = 5000, wholesale_price = 4500, is_active = true, ipos_sold_total = 0, image_url = null, ...rest } = {}) {
  const n = next()
  const category = category_id ?? (await makeCategory()).id
  const row = { code: `P${n}`, name: `Produk ${n}`, ipos_name: `PRODUK ${n}`, unit: 'PCS', ...rest }
  const { rows } = await query(
    `insert into products (code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock, is_active, ipos_sold_total, image_url)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning *`,
    [row.code, row.name, row.ipos_name, category, row.unit, retail_price, wholesale_price, stock, is_active, ipos_sold_total, image_url],
  )
  return rows[0]
}

export const tokenFor = (user) => jwt.sign({ sub: String(user.id), role: user.role }, env.JWT_SECRET, { expiresIn: '15m' })
