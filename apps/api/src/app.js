import express from 'express'
import { env } from './config/env.js'
import { errorHandler, notFound } from './lib/errors.js'
import { adminRoutes } from './routes/admin.js'
import { authRoutes } from './routes/auth.js'
import { cartRoutes } from './routes/cart.js'
import { chatRoutes } from './routes/chat.js'
import { orderRoutes } from './routes/orders.js'
import { catalogRoutes } from './routes/catalog.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  // req.ip dipakai batas percobaan login, jadi hanya hop proxy yang benar-benar ada yang dipercaya.
  // Produksi: pembeli → Vercel (menimpa X-Forwarded-For dengan IP pembeli) → proxy Render → API, jadi 2 hop.
  // shortcut: request langsung ke *.onrender.com bisa memalsukan IP untuk batas per (IP, akun); batas per akun tetap berlaku.
  // Tutup dengan header rahasia dari Vercel (transform request.headers) bila perlu.
  app.set('trust proxy', env.TRUST_PROXY_HOPS)
  app.use(securityHeaders)
  app.use(cors(env.WEB_ORIGIN))
  app.use(express.json({ limit: '100kb' }))

  const api = express.Router()
  api.get('/health', (req, res) => res.json({ ok: true }))
  api.use(catalogRoutes)
  api.use(authRoutes)
  api.use(cartRoutes)
  api.use(chatRoutes)
  api.use(orderRoutes)
  api.use('/admin', adminRoutes)
  app.use('/api/v1', api)

  app.use(notFound)
  app.use(errorHandler)
  return app
}

// API hanya mengirim JSON, jadi CSP paling ketat. Respons berisi data pribadi (token, profil, apa pun dengan Authorization) tidak boleh disimpan cache.
function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  })
  if (req.headers.authorization || /^\/api\/v1\/(auth|me)(\/|$)/.test(req.path)) res.set('Cache-Control', 'no-store')
  next()
}

// CORS hanya untuk WEB_ORIGIN. Credentials diizinkan untuk cookie refresh (tb_refresh) bila web dan API beda origin dalam satu site.
function cors(origin) {
  return (req, res, next) => {
    if (req.headers.origin === origin) {
      res.set('Access-Control-Allow-Origin', origin)
      res.set('Vary', 'Origin')
      res.set('Access-Control-Allow-Credentials', 'true')
      if (req.method === 'OPTIONS') {
        res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE')
        res.set('Access-Control-Allow-Headers', 'Authorization,Content-Type')
        res.set('Access-Control-Max-Age', '600')
        return res.sendStatus(204)
      }
    }
    next()
  }
}
