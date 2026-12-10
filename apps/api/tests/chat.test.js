import request from 'supertest'
import { describe, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { query } from '../src/config/db.js'
import { env } from '../src/config/env.js'
import { LIMITS } from '../src/lib/rateLimit.js'
import { makeUser, tokenFor } from './helpers.js'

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
})
