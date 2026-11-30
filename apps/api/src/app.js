import express from 'express'
import { env } from './config/env.js'
import { errorHandler, notFound } from './lib/errors.js'
import { authRoutes } from './routes/auth.js'
import { catalogRoutes } from './routes/catalog.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(cors(env.WEB_ORIGIN))
  app.use(express.json({ limit: '100kb' }))

  const api = express.Router()
  api.get('/health', (req, res) => res.json({ ok: true }))
  api.use(catalogRoutes)
  api.use(authRoutes)
  app.use('/api/v1', api)

  app.use(notFound)
  app.use(errorHandler)
  return app
}

// CORS hanya untuk WEB_ORIGIN; tanpa cookie karena auth lewat header Bearer.
function cors(origin) {
  return (req, res, next) => {
    if (req.headers.origin === origin) {
      res.set('Access-Control-Allow-Origin', origin)
      res.set('Vary', 'Origin')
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
