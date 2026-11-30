import { query } from '../config/db.js'
import { DELIVERY_RADIUS_KM, FREE_SHIPPING_MIN, shippingFeeFor } from '../config/rules.js'
import { AppError } from '../lib/errors.js'
import { distanceKm } from '../lib/geo.js'
import { PRODUCT_COLUMNS, tierOf, toProduct } from '../services/products.js'

// Stok tidak dipesan di sini; qty hanya dipotong ke stok saat ini dan perubahannya dilaporkan.
export async function validateCart(req, res) {
  const wanted = new Map()
  const seenPrice = new Map()
  for (const { product_id, qty, price } of req.body.items) {
    wanted.set(product_id, (wanted.get(product_id) ?? 0) + qty)
    if (price != null) seenPrice.set(product_id, price)
  }
  const { rows } = await query(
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
    const product = toProduct(row, req.user)
    const newQty = Math.min(qty, row.stock)
    if (newQty < qty) change('stock_reduced', newQty)
    const oldPrice = seenPrice.get(id)
    if (oldPrice != null && oldPrice !== product.price) {
      change('price_changed', newQty, { old_price: oldPrice, new_price: product.price })
    }
    items.push({ product, qty: newQty, subtotal: product.price * newQty })
  }
  const subtotal = items.reduce((sum, i) => sum + i.subtotal, 0)
  res.json({
    price_tier: tierOf(req.user),
    items,
    adjusted,
    subtotal,
    free_shipping_min: FREE_SHIPPING_MIN,
    amount_to_free_shipping: Math.max(0, FREE_SHIPPING_MIN - subtotal),
  })
}

export async function checkDelivery(req, res) {
  const { lat, lng, subtotal } = req.body
  const { rows } = await query('select lat, lng from store where id = 1')
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Data toko belum diisi.')
  const distance_km = distanceKm(rows[0], { lat, lng })
  const shipping_fee = shippingFeeFor(subtotal)
  res.json({
    distance_km,
    deliverable: distance_km <= DELIVERY_RADIUS_KM,
    radius_km: DELIVERY_RADIUS_KM,
    shipping_fee,
    free_shipping: shipping_fee === 0,
  })
}
