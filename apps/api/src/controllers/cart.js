import { DELIVERY_RADIUS_KM, FREE_SHIPPING_MIN, shippingFeeFor } from '../config/rules.js'
import { distanceKm } from '../lib/geo.js'
import { priceCart, storeLocation } from '../services/cart.js'
import { expireOverdue } from '../services/orders.js'
import { tierOf } from '../services/products.js'

export async function validateCart(req, res) {
  // Stok pesanan yang lewat batas bayar dikembalikan dulu supaya keranjang tidak menampilkan Habis palsu.
  await expireOverdue()
  const { items, adjusted, subtotal } = await priceCart(req.body.items, req.user)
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
  const distance_km = distanceKm(await storeLocation(), { lat, lng })
  const shipping_fee = shippingFeeFor(subtotal)
  res.json({
    distance_km,
    deliverable: distance_km <= DELIVERY_RADIUS_KM,
    radius_km: DELIVERY_RADIUS_KM,
    shipping_fee,
    free_shipping: shipping_fee === 0,
  })
}
