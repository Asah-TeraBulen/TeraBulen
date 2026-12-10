import request from 'supertest'
import { describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import { LIMITS } from '../src/lib/rateLimit.js'
import { makeProduct, makeUser, tokenFor } from './helpers.js'

const api = () => request(createApp())
const as = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` })

describe('/chat/*', () => {
  test('tamu → 401; tanpa AI_SERVICE_URL → 503 CHAT_UNAVAILABLE', async () => {
    expect((await api().post('/api/v1/chat/messages').send({ text: 'Halo' })).status).toBe(401)
    const user = await makeUser()
    const r = await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'Halo' })
    expect(r.status).toBe(503)
    expect(r.body.error.code).toBe('CHAT_UNAVAILABLE')
  })

  test('proxy AI memvalidasi harga/stok produk dari DB dan menyimpan riwayat chat', async () => {
    const user = await makeUser({ price_tier: 'wholesale' })
    const p = await makeProduct({ name: 'Indomie', retail_price: 3000, wholesale_price: 2700, stock: 4 })
    env.AI_SERVICE_URL = 'http://ai.test'
    vi.stubGlobal('fetch', async () =>
      new Response(
        JSON.stringify({
          intent: 'order_parse',
          text: 'Ini daftar belanjaanmu:',
          product_ids: [p.id],
          parsed_order: [{ query: 'indomie 10', product_id: p.id, requested_qty: 10 }],
        }),
        { status: 200 },
      ),
    )

    try {
      const sent = await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'beli indomie 10' })
      expect(sent.status).toBe(200)
      expect(sent.body).toMatchObject({ role: 'bot', intent: 'order_parse' })
      expect(sent.body.products[0]).toMatchObject({ id: p.id, price: 2700 })
      expect(sent.body.parsed_order[0]).toMatchObject({ status: 'low_stock', requested_qty: 10, qty: 4, subtotal: 10800 })

      const hist = await api().get('/api/v1/chat/history').set(as(user))
      expect(hist.status).toBe(200)
      expect(hist.body.map((m) => m.role)).toEqual(['user', 'bot'])
    } finally {
      delete env.AI_SERVICE_URL
      vi.unstubAllGlobals()
    }
  })

  test(`lebih dari ${LIMITS.chat.max} pesan per 10 menit → 429 tanpa memanggil AI dan tanpa menyimpan pesan`, async () => {
    const user = await makeUser()
    env.AI_SERVICE_URL = 'http://ai.test'
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ intent: 'greeting', text: 'Halo' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      for (let i = 0; i < LIMITS.chat.max; i++) {
        expect((await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'Halo' })).status).toBe(200)
      }
      const r = await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'Halo' })
      expect(r.status).toBe(429)
      expect(r.body.error.code).toBe('TOO_MANY_REQUESTS')
      expect(Number(r.headers['retry-after'])).toBeGreaterThan(0)
      expect(fetchMock).toHaveBeenCalledTimes(LIMITS.chat.max)
      const { rows } = await query(`select count(*)::int as n from chat_messages where role = 'user'`)
      expect(rows[0].n).toBe(LIMITS.chat.max)
    } finally {
      delete env.AI_SERVICE_URL
      vi.unstubAllGlobals()
    }
  })
})
