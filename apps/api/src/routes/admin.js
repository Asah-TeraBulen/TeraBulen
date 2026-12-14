import express from 'express'
import { z } from 'zod'
import * as adminDashboard from '../controllers/adminDashboard.js'
import * as adminOrders from '../controllers/adminOrders.js'
import * as adminProducts from '../controllers/adminProducts.js'
import * as adminStore from '../controllers/adminStore.js'
import * as wholesale from '../controllers/wholesale.js'
import { imageUpload } from '../lib/storage.js'
import { idParams, positiveId, validate } from '../lib/validate.js'
import { requireAuth, requireOwner } from '../middlewares/auth.js'

const wholesaleQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const ordersQuery = z.object({
  status: z.enum(['all', 'awaiting_verification', 'processing', 'completed', 'rejected', 'cancelled']).default('all'),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const orderStatusBody = z.object({
  status: z.enum(['out_for_delivery', 'ready_for_pickup', 'completed']),
})

const productsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: positiveId.optional(),
  low_stock: z.stringbool().optional(),
  active: z.enum(['all', 'active', 'hidden']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const productFields = z.object({
  code: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(200),
  ipos_name: z.string().trim().max(200).nullish().transform((v) => v || null),
  category_id: positiveId,
  unit: z.enum(['PCS', 'BKS', 'RCG']),
  retail_price: z.number().int().min(0).max(100_000_000),
  wholesale_price: z.number().int().min(0).max(100_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  low_stock_threshold: z.number().int().min(0).max(1_000_000),
  is_active: z.boolean(),
})

const productCreateBody = productFields.extend({
  low_stock_threshold: productFields.shape.low_stock_threshold.default(10),
  is_active: productFields.shape.is_active.default(true),
})

// Tanpa .default(): field yang tidak dikirim saat PATCH tidak menimpa nilai lama di DB.
const productUpdateBody = productFields
  .partial()
  .extend({ expected_stock: z.number().int().min(0).max(1_000_000).optional() })
  .superRefine((data, ctx) => {
    if (data.stock !== undefined && data.expected_stock === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['expected_stock'],
        message: 'Stok saat ini wajib dikirim saat mengubah stok.',
      })
    }
  })

const notificationsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

const readNotificationsBody = z.object({
  ids: z.array(positiveId).max(200).optional(),
})

const rejectBody = z.object({
  message: z.string().trim().max(300).nullish().transform((v) => v || null),
})

const rejectPaymentBody = z.object({
  reason: z.enum(['amount_mismatch', 'unreadable', 'not_received', 'insufficient_stock', 'other']),
  message: z.string().trim().max(500).nullish().transform((v) => v || null),
})

const priceTierBody = z.object({ price_tier: z.enum(['retail', 'wholesale']) })

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const openingHourItem = z
  .object({
    day: z.number().int().min(0).max(6),
    open: hhmm,
    close: hhmm,
    closed: z.boolean(),
  })
  .superRefine((item, ctx) => {
    if (!item.closed && item.open >= item.close) {
      ctx.addIssue({ code: 'custom', path: ['open'], message: 'Jam buka harus lebih awal dari jam tutup.' })
    }
  })

const storeUpdateBody = z.object({
  whatsapp: z.string().trim().regex(/^62\d{8,13}$/).optional(),
  qris_merchant_name: z.string().trim().min(1).max(100).optional(),
  tagline: z.string().trim().max(200).nullable().optional().transform((v) => (v === '' ? null : v)),
  address: z.string().trim().min(1).max(300).optional(),
  opening_hours: z
    .array(openingHourItem)
    .length(7)
    .superRefine((list, ctx) => {
      if (new Set(list.map((h) => h.day)).size !== 7) {
        ctx.addIssue({ code: 'custom', message: 'Jadwal harus mencakup hari 0 sampai 6 tanpa duplikat.' })
      }
    })
    .optional(),
})

// Semua rute /admin/* melewati pengecekan ini; tambahkan endpoint pemilik di bawahnya.
export const adminRoutes = express.Router()
adminRoutes.use(requireAuth, requireOwner)

adminRoutes.get('/dashboard', adminDashboard.getDashboard)
adminRoutes.get('/notifications/count', adminDashboard.notificationCount)
adminRoutes.get('/notifications', validate(notificationsQuery, 'query'), adminDashboard.listNotifications)
adminRoutes.post('/notifications/read', validate(readNotificationsBody), adminDashboard.readNotifications)

adminRoutes.get('/wholesale-applications', validate(wholesaleQuery, 'query'), wholesale.adminList)
adminRoutes.post('/wholesale-applications/:id/approve', idParams, wholesale.adminApprove)
adminRoutes.post('/wholesale-applications/:id/reject', idParams, validate(rejectBody), wholesale.adminReject)
adminRoutes.post('/customers/:id/price-tier', idParams, validate(priceTierBody), wholesale.adminSetPriceTier)

adminRoutes.get('/orders', validate(ordersQuery, 'query'), adminOrders.listOrders)
adminRoutes.get('/orders/:id', idParams, adminOrders.getOrder)
adminRoutes.post('/orders/:id/verify', idParams, adminOrders.verify)
adminRoutes.post('/orders/:id/reject', idParams, validate(rejectPaymentBody), adminOrders.reject)
adminRoutes.post('/orders/:id/status', idParams, validate(orderStatusBody), adminOrders.setStatus)

adminRoutes.get('/products', validate(productsQuery, 'query'), adminProducts.listProducts)
adminRoutes.post('/products', validate(productCreateBody), adminProducts.createProduct)
adminRoutes.patch('/products/:id', idParams, validate(productUpdateBody), adminProducts.updateProduct)
adminRoutes.delete('/products/:id', idParams, adminProducts.deleteProduct)
adminRoutes.post('/products/:id/image', idParams, imageUpload('image', 2 * 1024 * 1024), adminProducts.uploadProductImage)

adminRoutes.put('/store/qris', imageUpload('image', 2 * 1024 * 1024), adminStore.uploadQris)
adminRoutes.patch('/store', validate(storeUpdateBody), adminStore.updateStore)
