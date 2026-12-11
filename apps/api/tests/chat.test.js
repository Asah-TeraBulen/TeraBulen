import request from 'supertest'
import { describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { pool, query } from '../src/config/db.js'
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

  test('proxy AI mengirim pesan + riwayat ke layanan AE dan menyimpan balasan', async () => {
    const user = await makeUser()
    env.AI_SERVICE_URL = 'http://ai.test'
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ status: 'success', message: 'x', reply: 'Ada, **kak**.' }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    try {
      const first = await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'ada indomie?' })
      expect(first.status).toBe(200)
      expect(first.body).toMatchObject({ role: 'bot', text: 'Ada, kak.', intent: null, products: [], parsed_order: null })

      await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'harganya?' })
      const [url, init] = fetchMock.mock.calls[1]
      expect(url).toBe('http://ai.test/api/v1/chat')
      expect(JSON.parse(init.body)).toEqual({
        message: 'harganya?',
        chat_history: [
          { role: 'user', content: 'ada indomie?' },
          { role: 'assistant', content: 'Ada, kak.' },
        ],
        tipe_pembeli: 'eceran',
      })

      const hist = await api().get('/api/v1/chat/history').set(as(user))
      expect(hist.body.map((m) => m.role)).toEqual(['user', 'bot', 'user', 'bot'])
    } finally {
      delete env.AI_SERVICE_URL
      vi.unstubAllGlobals()
    }
  })

  test('layanan AE membalas status error (HTTP 200) → 503 dan pesan tidak disimpan', async () => {
    const user = await makeUser()
    env.AI_SERVICE_URL = 'http://ai.test'
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ status: 'error', message: 'gangguan' }), { status: 200 }))
    try {
      const r = await api().post('/api/v1/chat/messages').set(as(user)).send({ text: 'Halo' })
      expect(r.status).toBe(503)
      expect(r.body.error.code).toBe('CHAT_UNAVAILABLE')
      const { rows } = await query(`select count(*)::int as n from chat_messages where user_id = $1`, [user.id])
      expect(rows[0].n).toBe(0)
    } finally {
      delete env.AI_SERVICE_URL
      vi.unstubAllGlobals()
    }
  })

  test(`lebih dari ${LIMITS.chat.max} pesan per 10 menit → 429 tanpa memanggil AI dan tanpa menyimpan pesan`, async () => {
    const user = await makeUser()
    env.AI_SERVICE_URL = 'http://ai.test'
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: 'success', reply: 'Halo' }), { status: 200 }))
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

  test('riwayat dengan banyak balasan bot memakai satu query produk dan tetap menerima payload lama', async () => {
    const user = await makeUser()
    const a = await makeProduct({ name: 'Gula', retail_price: 15000 })
    const b = await makeProduct({ name: 'Teh', retail_price: 5000 })
    const payloads = [
      { products: [a.id] },
      { products: [{ id: b.id }] },
      { products: [a.id], parsed_order: [{ query: 'teh 2', product_id: b.id, requested_qty: 2 }] },
    ]
    for (const payload of payloads) {
      await query(`insert into chat_messages (user_id, role, intent, text, payload) values ($1, 'bot', 'product_info', 'x', $2)`, [user.id, JSON.stringify(payload)])
    }
    const spy = vi.spyOn(pool, 'query')
    try {
      const r = await api().get('/api/v1/chat/history').set(as(user))
      expect(r.body.map((m) => m.products.map((p) => p.name))).toEqual([['Gula'], ['Teh'], ['Gula']])
      expect(r.body[2].parsed_order[0]).toMatchObject({ product: { id: b.id }, qty: 2, subtotal: 10000 })
      expect(spy.mock.calls.filter(([sql]) => String(sql).includes('from products')).length).toBe(1)
    } finally {
      spy.mockRestore()
    }
  })
})
