import express from 'express'
import { z } from 'zod'
import * as cart from '../controllers/cart.js'
import { validate } from '../lib/validate.js'
import { optionalAuth, requireAuth } from '../middlewares/auth.js'

export const cartItems = z
  .array(
    z.object({
      product_id: z.number().int().positive(),
      qty: z.number().int().min(1).max(9999),
      // Harga yang terakhir dilihat pembeli; kalau beda dengan harga sekarang dilaporkan price_changed.
      price: z.number().int().min(0).max(100_000_000).nullish(),
    }),
  )
  .max(100)

const cartBody = z.object({ items: cartItems })

const deliveryBody = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  subtotal: z.number().int().min(0).max(100_000_000),
})

export const cartRoutes = express.Router()
cartRoutes.post('/cart/validate', validate(cartBody), optionalAuth, cart.validateCart)
cartRoutes.post('/delivery/check', requireAuth, validate(deliveryBody), cart.checkDelivery)
