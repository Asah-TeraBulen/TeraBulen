import { query } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { PRODUCT_COLUMNS, toProduct } from './products.js'

export async function storeLocation(db = { query }) {
  const { rows } = await db.query('select lat, lng from store where id = 1')
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Data toko belum diisi.')
  return rows[0]
}

// Harga dan stok dari database untuk isi keranjang klien. Dipakai /cart/validate dan /orders.
// Stok tidak dipesan di sini (pesanan menahannya lewat reserveStock); qty hanya dipotong ke stok saat ini dan perubahannya dilaporkan di adjusted.
export async function priceCart(inputItems, user, db = { query }) {
  // Baris ganda untuk produk yang sama digabung qty-nya.
  const wanted = new Map()
  const seenPrice = new Map()
  for (const { product_id, qty, price } of inputItems) {
    wanted.set(product_id, (wanted.get(product_id) ?? 0) + qty)
    if (price != null) seenPrice.set(product_id, price)
  }
  const { rows } = await db.query(
    `select ${PRODUCT_COLUMNS}, p.is_active from products p join categories c on c.id = p.category_id where p.id = any($1)`,
    [[...wanted.keys()]],
  )
  const byId = new Map(rows.map((r) => [r.id, r]))
  const items = []
  const adjusted = []
  for (const [id, qty] of wanted) {
    const row = byId.get(id)
    const change = (reason, new_qty, extra = {}) =>
      adjusted.push({ product_id: id, ...(row && { name: row.name }), requested_qty: qty, new_qty, reason, ...extra })
    if (!row?.is_active) {
      change('product_removed', 0)
      continue
    }
    if (row.stock === 0) {
      change('out_of_stock', 0)
      continue
    }
    const product = toProduct(row, user)
    const newQty = Math.min(qty, row.stock)
    if (newQty < qty) change('stock_reduced', newQty)
    const oldPrice = seenPrice.get(id)
    if (oldPrice != null && oldPrice !== product.price) {
      change('price_changed', newQty, { old_price: oldPrice, new_price: product.price })
    }
    items.push({ product, qty: newQty, subtotal: product.price * newQty })
  }
  return { items, adjusted, subtotal: items.reduce((sum, i) => sum + i.subtotal, 0) }
}
