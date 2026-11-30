import express from 'express'
import { z } from 'zod'
import * as adminOrders from '../controllers/adminOrders.js'
import * as wholesale from '../controllers/wholesale.js'
import { validate } from '../lib/validate.js'
import { requireAuth, requireOwner } from '../middlewares/auth.js'

const idParams = validate(z.object({ id: z.coerce.number().int().positive() }), 'params')

const wholesaleQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const rejectBody = z.object({
  message: z.string().trim().max(300).nullish().transform((v) => v || null),
})

const rejectPaymentBody = z.object({
  reason: z.enum(['amount_mismatch', 'unreadable', 'not_received', 'insufficient_stock', 'other']),
  message: z.string().trim().max(500).nullish().transform((v) => v || null),
})

const priceTierBody = z.object({ price_tier: z.enum(['retail', 'wholesale']) })

// Semua rute /admin/* melewati pengecekan ini; tambahkan endpoint pemilik di bawahnya.
export const adminRoutes = express.Router()
adminRoutes.use(requireAuth, requireOwner)

adminRoutes.get('/wholesale-applications', validate(wholesaleQuery, 'query'), wholesale.adminList)
adminRoutes.post('/wholesale-applications/:id/approve', idParams, wholesale.adminApprove)
adminRoutes.post('/wholesale-applications/:id/reject', idParams, validate(rejectBody), wholesale.adminReject)
adminRoutes.post('/customers/:id/price-tier', idParams, validate(priceTierBody), wholesale.adminSetPriceTier)

adminRoutes.get('/orders/:id', idParams, adminOrders.getOrder)
adminRoutes.post('/orders/:id/verify', idParams, adminOrders.verify)
adminRoutes.post('/orders/:id/reject', idParams, validate(rejectPaymentBody), adminOrders.reject)
