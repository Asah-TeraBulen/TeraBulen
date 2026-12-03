import express from 'express'
import { z } from 'zod'
import * as catalog from '../controllers/catalog.js'
import { validate } from '../lib/validate.js'
import { optionalAuth } from '../middlewares/auth.js'

const id = z.coerce.number().int().positive()

const productsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: id.optional(),
  sort: z.enum(['popular', 'name', 'price_asc', 'price_desc']).default('popular'),
  available: z.stringbool().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const topQuery = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(6),
  days: z.coerce.number().int().min(1).optional(),
})

export const catalogRoutes = express.Router()
catalogRoutes.get('/store', catalog.getStore)
catalogRoutes.get('/categories', catalog.listCategories)
catalogRoutes.get('/products', validate(productsQuery, 'query'), optionalAuth, catalog.listProducts)
catalogRoutes.get('/products/:id', validate(z.object({ id }), 'params'), optionalAuth, catalog.getProduct)
catalogRoutes.get('/analytics/top-products', validate(topQuery, 'query'), optionalAuth, catalog.topProducts)
