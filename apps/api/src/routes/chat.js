import express from 'express'
import { z } from 'zod'
import * as chat from '../controllers/chat.js'
import { validate } from '../lib/validate.js'
import { requireAuth } from '../middlewares/auth.js'

const messageBody = z.object({
  text: z.string().trim().min(1).max(1000),
})

const historyQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
})

export const chatRoutes = express.Router()
chatRoutes.use('/chat', requireAuth)
chatRoutes.post('/chat/messages', validate(messageBody), chat.sendMessage)
chatRoutes.get('/chat/history', validate(historyQuery, 'query'), chat.history)
