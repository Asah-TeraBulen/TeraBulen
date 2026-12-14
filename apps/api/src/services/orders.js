import { query, tx } from '../config/db.js'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'
import { signedUrl } from '../lib/storage.js'
import { toStoreTime } from '../lib/time.js'
import { UNIT_LABELS } from './products.js'

// Status yang sedang menahan stok pesanan: ditahan saat checkout, dilepas saat expired, cancelled, atau payment_rejected (ketiganya status akhir).
export const RESERVED_STATUSES = ['awaiting_payment', 'awaiting_verification', 'processing', 'out_for_delivery', 'ready_for_pickup', 'completed']

// Pemanggil sudah mengunci baris pesanan. Produk dikunci berurutan id supaya transaksi bersamaan tidak deadlock;
// "no key update" karena insert order_items memegang kunci FK (key share) di produk yang sama.
export async function reserveStock(db, orderId) {
  const { rows } = await db.query(
    `select p.id as product_id, i.name, i.qty, p.stock as current_stock
     from order_items i join products p on p.id = i.product_id
     where i.order_id = $1 order by p.id for no key update of p`,
    [orderId],
  )
  const short = rows.filter((r) => r.current_stock < r.qty)
  if (short.length) throw new AppError(409, 'INSUFFICIENT_STOCK', 'Stok beberapa barang berubah. Periksa keranjang lagi.', undefined, short)
  await db.query(
    `update products p set stock = p.stock - i.qty, updated_at = now() from order_items i where i.order_id = $1 and i.product_id = p.id`,
    [orderId],
  )
}

export async function releaseStock(db, orderIds) {
  await db.query(
    'select id from products where id in (select product_id from order_items where order_id = any($1)) order by id for no key update',
    [orderIds],
  )
  await db.query(
    `update products p set stock = p.stock + r.qty, updated_at = now()
     from (select product_id, sum(qty)::int as qty from order_items where order_id = any($1) group by product_id) r
     where r.product_id = p.id`,
    [orderIds],
  )
}

const EXPIRE_THROTTLE_MS = 10_000
let lastExpireAt = 0

export function resetExpireThrottle() {
  lastExpireAt = 0
}

// Jalur baca memanggil tanpa argumen dan di-throttle 10 detik; jalur tulis dan cron (server.js) memakai { force: true }.
// Update yang sama dari dua transaksi hanya mengembalikan baris di salah satunya, jadi stok tidak dilepas dua kali.
// shortcut: throttle per proses; pindahkan ekspirasi ke pg_cron bila API berjalan lebih dari satu instance.
export async function expireOverdue({ force = false } = {}) {
  if (!force && Date.now() - lastExpireAt < EXPIRE_THROTTLE_MS) return
  lastExpireAt = Date.now() // diisi sebelum await supaya request bersamaan dalam jendela yang sama ikut terlewati
  await tx(async (db) => {
    const { rows } = await db.query(
      `update orders set status = 'expired' where status = 'awaiting_payment' and pay_before <= now() returning id, pay_before`,
    )
    if (!rows.length) return
    const ids = rows.map((r) => r.id)
    await db.query(
      `insert into order_events (order_id, status, created_at) select id, 'expired', pay_before from orders where id = any($1)`,
      [ids],
    )
    // Pesanan kedaluwarsa tidak perlu ditindaklanjuti pemilik, jadi notifikasinya tidak dihitung belum dibaca.
    await db.query('update notifications set read_at = now() where order_id = any($1) and read_at is null', [ids])
    await releaseStock(db, ids)
  })
}

// Kolom baris daftar pesanan pemilik (toAdminOrderRow); dipakai dengan `from orders o join users u on u.id = o.user_id`.
export const ADMIN_ORDER_COLUMNS = `o.*, u.name as customer_name, u.shop_name,
  (select count(*)::int from order_items i where i.order_id = o.id) as item_count,
  (select coalesce(array_agg(i.name order by i.name), '{}') from order_items i where i.order_id = o.id) as item_names,
  (select coalesce(jsonb_agg(e order by e.created_at, e.id), '[]') from order_events e where e.order_id = o.id) as events`

const DELIVERY_STEPS = ['created', 'proof_uploaded', 'verified', 'prepared', 'out_for_delivery', 'completed']
const PICKUP_STEPS = ['created', 'proof_uploaded', 'verified', 'prepared', 'ready_for_pickup', 'completed']

// Langkah yang sedang berjalan per status; status akhir selain completed tidak punya langkah berjalan.
const CURRENT_STEP = {
  awaiting_payment: 1,
  payment_rejected: null,
  awaiting_verification: 2,
  processing: 3,
  out_for_delivery: 4,
  ready_for_pickup: 4,
  completed: 6,
  expired: null,
  cancelled: null,
}

// Langkah ke-i selesai pada saat status yang melewatinya tercatat di order_events.
export function timeline(order, events) {
  const lastAt = (...statuses) => events.findLast((e) => statuses.includes(e.status))?.created_at ?? null
  const doneAt = [
    order.created_at,
    lastAt('awaiting_verification'),
    lastAt('processing'),
    lastAt('out_for_delivery', 'ready_for_pickup'),
    lastAt('completed'),
    lastAt('completed'),
  ]
  const current = CURRENT_STEP[order.status]
  const steps = order.fulfillment === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS
  return steps.map((step, i) => {
    const state = current === null ? (i === 0 ? 'done' : 'upcoming') : i < current ? 'done' : i === current ? 'current' : 'upcoming'
    return { step, at: state === 'done' ? toStoreTime(doneAt[i]) : null, state }
  })
}

// Alasan penolakan untuk pesanan yang berakhir karena bukti bayar ditolak.
export function rejectionOf(order, events) {
  if (order.status !== 'payment_rejected') return null
  const e = events.findLast((ev) => ev.status === 'payment_rejected')
  return e ? { reason: e.reason, message: e.message, rejected_at: toStoreTime(e.created_at) } : null
}

export function toOrderSummary(o) {
  return {
    id: o.id,
    code: o.code,
    status: o.status,
    fulfillment: o.fulfillment,
    item_count: o.item_count,
    total: o.total,
    price_tier: o.price_tier,
    created_at: toStoreTime(o.created_at),
    pay_before: toStoreTime(o.pay_before),
    rejection: rejectionOf(o, o.events ?? []),
  }
}

export function itemsPreview(names = []) {
  if (!names.length) return ''
  if (names.length <= 2) return names.join(', ')
  return `${names[0]}, ${names[1]}, +${names.length - 2}`
}

export function toAdminOrderRow(o) {
  return {
    ...toOrderSummary(o),
    customer_name: o.customer_name,
    shop_name: o.shop_name ?? null,
    items_preview: itemsPreview(o.item_names ?? []),
  }
}

// Bentuk Order di contract. userId diisi untuk pembeli: pesanan orang lain = null (dibalas NOT_FOUND).
export async function getOrder(id, userId = null, db = { query }) {
  const { rows } = await db.query(
    `select o.*,
       (select coalesce(jsonb_agg(i order by i.name), '[]') from order_items i where i.order_id = o.id) as items,
       (select coalesce(jsonb_agg(e order by e.created_at, e.id), '[]') from order_events e where e.order_id = o.id) as events,
       (select to_jsonb(pp) from payment_proofs pp where pp.order_id = o.id order by pp.uploaded_at desc, pp.id desc limit 1) as proof
     from orders o where o.id = $1 and ($2::bigint is null or o.user_id = $2)`,
    [id, userId],
  )
  const o = rows[0]
  if (!o) return null
  return {
    id: o.id,
    code: o.code,
    status: o.status,
    fulfillment: o.fulfillment,
    price_tier: o.price_tier,
    items: o.items.map((i) => ({
      product_id: i.product_id,
      code: i.code,
      name: i.name,
      unit: i.unit,
      unit_label: UNIT_LABELS[i.unit] ?? i.unit.toLowerCase(),
      qty: i.qty,
      price: i.price,
      subtotal: i.subtotal,
    })),
    subtotal: o.subtotal,
    shipping_fee: o.shipping_fee,
    total: o.total,
    recipient_name: o.recipient_name,
    recipient_phone: o.recipient_phone,
    note: o.note,
    delivery:
      o.fulfillment === 'delivery'
        ? { address: o.delivery_address, lat: o.delivery_lat, lng: o.delivery_lng, distance_km: o.distance_km }
        : null,
    timeline: timeline(o, o.events),
    // Bukti terbaru saja; URL bertanda tangan berlaku 1 jam karena bucket bukti bayar privat.
    payment_proof: o.proof && {
      // Storage sempat gagal → null, supaya pemilik tetap bisa memverifikasi dan halaman bisa dimuat ulang.
      image_url: await signedUrl(env.STORAGE_BUCKET_PROOFS, o.proof.image_path).catch((err) => {
        console.error('URL bukti bayar gagal dibuat:', err.message)
        return null
      }),
      uploaded_at: toStoreTime(o.proof.uploaded_at),
    },
    rejection: rejectionOf(o, o.events),
    created_at: toStoreTime(o.created_at),
    pay_before: toStoreTime(o.pay_before),
  }
}

const NEXT_ACTION = {
  awaiting_verification: () => 'verify',
  processing: (o) => (o.fulfillment === 'delivery' ? 'mark_out_for_delivery' : 'mark_ready_for_pickup'),
  out_for_delivery: () => 'mark_completed',
  ready_for_pickup: () => 'mark_completed',
}

// Bentuk AdminOrder: Order + data pembeli, stok saat ini per barang, dan aksi berikutnya untuk pemilik.
export async function getAdminOrder(id, db = { query }) {
  const order = await getOrder(id, null, db)
  if (!order) return null
  const { rows } = await db.query(
    `select u.id, u.name, u.shop_name, u.phone, u.price_tier,
       (select jsonb_object_agg(p.id, p.stock) from order_items i join products p on p.id = i.product_id where i.order_id = o.id) as stock
     from orders o join users u on u.id = o.user_id where o.id = $1`,
    [id],
  )
  const { stock, ...customer } = rows[0]
  return {
    ...order,
    customer,
    // Stok pesanan yang sedang ditahan selalu aman; peringatan hanya untuk pesanan yang stoknya sudah dilepas.
    items: order.items.map((i) => ({
      ...i,
      current_stock: stock[i.product_id],
      stock_sufficient: RESERVED_STATUSES.includes(order.status) || stock[i.product_id] >= i.qty,
    })),
    next_action: NEXT_ACTION[order.status]?.(order) ?? null,
  }
}
