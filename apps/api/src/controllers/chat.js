import { query, tx } from '../config/db.js'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'
import { LIMITS, reserve } from '../lib/rateLimit.js'
import { toStoreTime } from '../lib/time.js'
import { PRODUCT_COLUMNS, toProduct } from '../services/products.js'

const INTENTS = new Set(['greeting', 'product_info', 'order_parse', 'out_of_scope'])

async function fetchProductsMap(ids) {
  const clean = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))]
  if (!clean.length) return new Map()
  const { rows } = await query(
    `select ${PRODUCT_COLUMNS} from products p join categories c on c.id = p.category_id where p.id = any($1) and p.is_active`,
    [clean],
  )
  return new Map(rows.map((r) => [r.id, r]))
}

// Semua ID produk yang dirujuk payload bot; payload lama menyimpan angka atau objek {id}/{product_id}.
function payloadIds(payload) {
  if (!payload) return []
  const ids = []
  for (const item of Array.isArray(payload.products) ? payload.products : []) {
    const id = typeof item === 'number' ? item : item?.product_id ?? item?.id
    if (id != null) ids.push(Number(id))
  }
  for (const line of Array.isArray(payload.parsed_order) ? payload.parsed_order : []) {
    const id = line.product_id ?? line.product?.id
    if (id != null) ids.push(Number(id))
    for (const s of line.suggestions ?? []) {
      const sid = typeof s === 'number' ? s : s?.product_id ?? s?.id
      if (sid != null) ids.push(Number(sid))
    }
  }
  return ids
}

// Memastikan harga/stok di kartu produk dan parsed_order selalu berasal dari database terkini (byId dari fetchProductsMap).
function hydratePayload(payload, user, byId) {
  if (!payload) return { products: [], parsed_order: null }

  const rawProducts = Array.isArray(payload.products) ? payload.products : []
  const rawParsed = Array.isArray(payload.parsed_order) ? payload.parsed_order : null

  const products = rawProducts
    .map((item) => {
      const id = Number(typeof item === 'number' ? item : item?.product_id ?? item?.id)
      const row = byId.get(id)
      return row ? toProduct(row, user) : null
    })
    .filter(Boolean)
    .slice(0, 3)

  let parsed_order = null
  if (rawParsed) {
    parsed_order = rawParsed.map((line) => {
      const id = Number(line.product_id ?? line.product?.id)
      const requested_qty = Math.max(0, Math.trunc(Number(line.requested_qty ?? line.qty ?? 1)) || 1)
      const row = byId.get(id)
      const suggestions = (line.suggestions ?? [])
        .map((s) => {
          const sid = Number(typeof s === 'number' ? s : s?.product_id ?? s?.id)
          const sRow = byId.get(sid)
          return sRow ? toProduct(sRow, user) : null
        })
        .filter(Boolean)
        .slice(0, 3)

      if (!row) {
        return {
          query: String(line.query ?? ''),
          status: 'not_found',
          product: null,
          requested_qty,
          qty: 0,
          subtotal: null,
          ...(suggestions.length ? { suggestions } : {}),
        }
      }
      const product = toProduct(row, user)
      if (row.stock === 0) {
        return { query: String(line.query ?? row.name), status: 'out_of_stock', product, requested_qty, qty: 0, subtotal: 0 }
      }
      const qty = Math.min(requested_qty, row.stock)
      const status = qty < requested_qty || row.stock <= row.low_stock_threshold ? 'low_stock' : 'ok'
      return {
        query: String(line.query ?? row.name),
        status,
        product,
        requested_qty,
        qty,
        subtotal: product.price * qty,
      }
    })
  }

  return { products, parsed_order }
}

function toChatMessage(row, hydrated) {
  return {
    id: row.id,
    role: row.role,
    intent: row.intent ?? null,
    text: row.text,
    products: hydrated?.products ?? [],
    parsed_order: hydrated?.parsed_order ?? null,
    created_at: toStoreTime(row.created_at),
  }
}

// Layanan AE: POST {AI_SERVICE_URL}/api/v1/chat {message, chat_history} → {status, reply}. Lihat docs/api/internal-ai.md.

async function callAiService(text, user) {
  if (!env.AI_SERVICE_URL) {
    throw new AppError(503, 'CHAT_UNAVAILABLE', 'Layanan asisten toko sedang tidak tersedia.')
  }

  const { rows } = await query(
    `select role, text from chat_messages where user_id = $1 order by created_at desc, id desc limit 10`,
    [user.id],
  )

  const chat_history = rows.reverse().map((r) => ({
    role: r.role === 'bot' ? 'assistant' : 'user',
    content: r.text,
  }))

  const tipe_pembeli =
    user?.role === 'owner'
      ? 'owner'
      : user?.price_tier === 'wholesale'
        ? 'warung'
        : 'eceran'

  const headers = { 'Content-Type': 'application/json' }
  if (env.AI_INTERNAL_KEY) headers['X-Internal-Key'] = env.AI_INTERNAL_KEY

  let res
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/api/v1/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message: text, chat_history, tipe_pembeli }),
      signal: AbortSignal.timeout(env.AI_TIMEOUT_MS),
    })
  } catch (err) {
    if (err?.name === 'TimeoutError') {
      throw new AppError(503, 'CHAT_UNAVAILABLE', 'Asisten toko sedang bangun. Coba kirim lagi dalam setengah menit.')
    }
    throw new AppError(503, 'CHAT_UNAVAILABLE', 'Layanan asisten toko sedang tidak tersedia. Coba lagi nanti.')
  }

  if (!res.ok) {
    throw new AppError(503, 'CHAT_UNAVAILABLE', 'Layanan asisten toko sedang sibuk. Coba lagi nanti.')
  }

  const data = await res.json().catch(() => null)

  if (data?.status !== 'success' || typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new AppError(503, 'CHAT_UNAVAILABLE', 'Balasan asisten toko tidak valid. Coba lagi nanti.')
  }

  const rawProducts = Array.isArray(data.products) ? data.products : []
  const rawParsed = Array.isArray(data.parsed_order) ? data.parsed_order : null

  return {
    intent: INTENTS.has(data.intent) ? data.intent : null,
    text: data.reply.replace(/\*\*(.+?)\*\*/g, '$1').trim(),
    payload: {
      products: rawProducts
        .map((item) => {
          const id = Number(typeof item === 'number' ? item : item?.product_id ?? item?.id)
          return Number.isInteger(id) && id > 0 ? id : null
        })
        .filter(Boolean),
      parsed_order: rawParsed
        ? rawParsed
            .map((line) => ({
              product_id: Number(line.product_id ?? line.product?.id),
              query: String(line.query ?? line.nama_item ?? ''),
              requested_qty: Number(line.requested_qty ?? line.jumlah ?? 1),
            }))
            .filter((line) => Number.isInteger(line.product_id) && line.product_id > 0)
        : null,
    },
  }
}


export async function sendMessage(req, res) {
  const { text } = req.body
  // Sebelum memanggil layanan AI: tiap pesan memanggil LLM berbayar.
  const wait = await reserve([{ key: `chat:${req.user.id}`, limit: LIMITS.chat }])
  if (wait) {
    res.set('Retry-After', String(wait))
    throw new AppError(429, 'TOO_MANY_REQUESTS', `Asisten toko sedang menerima terlalu banyak pesan dari akun ini. Coba lagi dalam ${Math.ceil(wait / 60)} menit.`)
  }
  const ai = await callAiService(text, req.user)
  const hydrated = hydratePayload(ai.payload, req.user, await fetchProductsMap(payloadIds(ai.payload)))

  // Simpan referensi ringan (ID & query) di DB; harga/stok selalu diambil ulang dari DB saat dibaca.
  const storedPayload = {
    products: hydrated.products.map((p) => p.id),
    parsed_order: hydrated.parsed_order
      ? hydrated.parsed_order.map((l) => ({
          query: l.query,
          product_id: l.product?.id ?? null,
          requested_qty: l.requested_qty,
          suggestions: (l.suggestions ?? []).map((s) => s.id),
        }))
      : null,
  }

  const botRow = await tx(async (db) => {
    await db.query(`insert into chat_messages (user_id, role, text) values ($1, 'user', $2)`, [req.user.id, text])
    const { rows } = await db.query(
      `insert into chat_messages (user_id, role, intent, text, payload)
       values ($1, 'bot', $2, $3, $4) returning *`,
      [req.user.id, ai.intent, ai.text, JSON.stringify(storedPayload)],
    )
    return rows[0]
  })

  res.json(toChatMessage(botRow, hydrated))
}

export async function history(req, res) {
  const { limit } = req.query
  const { rows } = await query(
    `select * from (
       select * from chat_messages where user_id = $1 order by created_at desc, id desc limit $2
     ) recent order by created_at asc, id asc`,
    [req.user.id, limit],
  )
  const byId = await fetchProductsMap(rows.flatMap((r) => (r.role === 'bot' ? payloadIds(r.payload) : [])))
  res.json(rows.map((row) => (row.role === 'user' ? toChatMessage(row) : toChatMessage(row, hydratePayload(row.payload, req.user, byId)))))
}
