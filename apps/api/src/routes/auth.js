import express from 'express'
import { z } from 'zod'
import * as auth from '../controllers/auth.js'
import * as wholesale from '../controllers/wholesale.js'
import { validate } from '../lib/validate.js'
import { requireAuth } from '../middlewares/auth.js'
import { PHONE_PATTERN } from '../services/users.js'

const name = z.string().trim().min(1).max(100)
// Kosong = tidak diisi, supaya field opsional di form tidak perlu dihapus dari body.
const optionalText = z.string().trim().max(200).nullish().transform((v) => v || null)

const registerBody = z.object({
  name,
  shop_name: optionalText,
  shop_address: optionalText,
  phone: z.string().trim().regex(PHONE_PATTERN),
  password: z.string().min(8).max(200),
})

const loginBody = z.object({
  phone: z.string().trim().min(1),
  password: z.string().min(1).max(200),
})

const updateBody = z.object({
  name: name.optional(),
  shop_name: z.string().trim().max(200).nullable().optional().transform((v) => (v === '' ? null : v)),
})

const applyBody = z.object({
  shop_name: z.string().trim().min(1).max(200),
  shop_address: optionalText,
  note: z.string().trim().max(300).nullish().transform((v) => v || null),
})

export const authRoutes = express.Router()
authRoutes.post('/auth/register', validate(registerBody), auth.register)
authRoutes.post('/auth/login', validate(loginBody), auth.login)
authRoutes.post('/auth/refresh', auth.refresh)
authRoutes.post('/auth/logout', auth.logout)
authRoutes.get('/me', requireAuth, auth.getMe)
authRoutes.patch('/me', requireAuth, validate(updateBody), auth.updateMe)
authRoutes.get('/me/wholesale-application', requireAuth, wholesale.getMyApplication)
authRoutes.post('/me/wholesale-application', requireAuth, validate(applyBody), wholesale.apply)
