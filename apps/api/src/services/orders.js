import { query } from '../config/db.js'
import { env } from '../config/env.js'
import { signedUrl } from '../lib/storage.js'
import { toStoreTime } from '../lib/time.js'
import { UNIT_LABELS } from './products.js'

// shortcut: pesanan lewat batas bayar diubah ke expired saat data pesanan dibaca, bukan oleh tugas terjadwal;
// cukup untuk prototipe karena status hanya terlihat lewat API. Ganti dengan cron bila perlu notifikasi saat kedaluwarsa.
export async function expireOverdue(db = { query }) {
  await db.query(
    `with e as (
       update orders set status = 'expired' where status = 'awaiting_payment' and pay_before <= now() returning id, pay_before
     ),
     ev as (insert into order_events (order_id, status, created_at) select id, 'expired', pay_before from e),
     -- Pesanan kedaluwarsa tidak perlu ditindaklanjuti pemilik, jadi notifikasinya tidak dihitung belum dibaca.
     n as (update notifications set read_at = now() where order_id in (select id from e) and read_at is null)
     select 1`,
  )
}

// Kolom baris daftar pesanan pemilik (toAdminOrderRow); dipakai dengan `from orders o join users u on u.id = o.user_id`.
export const ADMIN_ORDER_COLUMNS = `o.*, u.name as customer_name, u.shop_name,
  (select count(*)::int from order_items i where i.order_id = o.id) as item_count,
  (select coalesce(array_agg(i.name order by i.name), '{}') from order_items i where i.order_id = o.id) as item_names,
  (select coalesce(jsonb_agg(e order by e.created_at, e.id), '[]') from order_events e where e.order_id = o.id) as events`

const DELIVERY_STEPS = ['created', 'proof_uploaded', 'verified', 'prepared', 'out_for_delivery', 'completed']
const PICKUP_STEPS = ['created', 'proof_uploaded', 'verified', 'prepared', 'ready_for_pickup', 'completed']

// Langkah yang sedang berjalan per status; expired dan cancelled tidak punya langkah berjalan.
const CURRENT_STEP = {
  awaiting_payment: 1,
  payment_rejected: 1,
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

// Alasan penolakan hanya tampil selama pesanan masih menunggu unggah ulang.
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
    items: order.items.map((i) => ({ ...i, current_stock: stock[i.product_id], stock_sufficient: stock[i.product_id] >= i.qty })),
    next_action: NEXT_ACTION[order.status]?.(order) ?? null,
  }
}
