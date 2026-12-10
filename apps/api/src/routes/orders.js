import express from 'express'
import { z } from 'zod'
import * as orders from '../controllers/orders.js'
import { imageUpload } from '../lib/storage.js'
import { idParams, validate } from '../lib/validate.js'
import { rejectOwner, requireAuth } from '../middlewares/auth.js'
import { PHONE_PATTERN } from '../services/users.js'
import { cartItems } from './cart.js'

const text = (max) => z.string().trim().max(max).nullish().transform((v) => v || null)

const orderBody = z
  .object({
    items: cartItems.min(1),
    fulfillment: z.enum(['delivery', 'pickup']),
    address: text(300),
    lat: z.number().min(-90).max(90).nullish(),
    lng: z.number().min(-180).max(180).nullish(),
    recipient_name: z.string().trim().min(1).max(100),
    recipient_phone: z.string().trim().regex(PHONE_PATTERN),
    note: text(500),
  })
  .superRefine((o, ctx) => {
    if (o.fulfillment !== 'delivery') return
    for (const field of ['address', 'lat', 'lng']) {
      if (o[field] == null) ctx.addIssue({ code: 'custom', path: [field], message: 'Wajib untuk pesanan antar' })
    }
  })

const listQuery = z.object({
  group: z.enum(['active', 'done']).default('active'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

export const orderRoutes = express.Router()
orderRoutes.use('/orders', requireAuth)
orderRoutes.post('/orders', rejectOwner, validate(orderBody), orders.createOrder)
orderRoutes.get('/orders', validate(listQuery, 'query'), orders.listMyOrders)
orderRoutes.get('/orders/last', orders.lastOrder)
orderRoutes.get('/orders/:id', idParams, orders.getMyOrder)
orderRoutes.post('/orders/:id/cancel', idParams, orders.cancelMyOrder)
orderRoutes.post('/orders/:id/payment-proof', idParams, imageUpload('image', 4 * 1024 * 1024), orders.uploadPaymentProof)
