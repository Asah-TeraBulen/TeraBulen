import { randomUUID } from 'node:crypto'
import { query, tx } from '../config/db.js'
import { env } from '../config/env.js'
import { DELIVERY_RADIUS_KM, MAX_UNPAID_ORDERS, PAYMENT_WINDOW_MINUTES, shippingFeeFor } from '../config/rules.js'
import { AppError } from '../lib/errors.js'
import { distanceKm } from '../lib/geo.js'
import { deleteObject, uploadObject } from '../lib/storage.js'
import { toStoreTime } from '../lib/time.js'
import { priceCart, storeLocation } from '../services/cart.js'
import { expireOverdue, getOrder, releaseStock, reserveStock, toOrderSummary } from '../services/orders.js'
import { PRODUCT_COLUMNS, tierOf, toProduct } from '../services/products.js'
import { normalizePhone } from '../services/users.js'
import { notifyOwnerProof } from '../services/notify.js'

// Harga, subtotal, ongkir, dan jarak dihitung ulang di server; klien hanya mengirim product_id dan qty.
export async function createOrder(req, res) {
  const { items: input, fulfillment, address, lat, lng, recipient_name, recipient_phone, note } = req.body
  await expireOverdue()
  const id = await tx(async (db) => {
    // Kunci akun supaya checkout bersamaan dari akun yang sama dihitung satu per satu.
    await db.query('select id from users where id = $1 for no key update', [req.user.id])
    const unpaid = await db.query(
      `select count(*)::int as n from orders where user_id = $1 and status = 'awaiting_payment' and pay_before > now()`,
      [req.user.id],
    )
    if (unpaid.rows[0].n >= MAX_UNPAID_ORDERS) {
      throw new AppError(
        409,
        'TOO_MANY_UNPAID_ORDERS',
        `Kamu masih punya ${MAX_UNPAID_ORDERS} pesanan yang belum dibayar. Bayar atau batalkan salah satunya dulu di Pesanan saya.`,
      )
    }
    const cart = await priceCart(input, req.user, db)
    const stockIssues = cart.adjusted.filter((a) => a.reason !== 'price_changed')
    if (stockIssues.length) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', 'Stok beberapa barang berubah. Periksa keranjang lagi.', undefined, cart.adjusted)
    }
    if (cart.adjusted.length) {
      throw new AppError(409, 'PRICE_CHANGED', 'Harga beberapa barang berubah. Periksa keranjang lagi.', undefined, cart.adjusted)
    }

    let distance = null
    if (fulfillment === 'delivery') {
      distance = distanceKm(await storeLocation(db), { lat, lng })
      if (distance > DELIVERY_RADIUS_KM) {
        throw new AppError(422, 'OUT_OF_DELIVERY_RANGE', `Alamat di luar jangkauan antar ${DELIVERY_RADIUS_KM} km. Pilih ambil di toko.`, 'lat')
      }
    }
    const shipping = fulfillment === 'delivery' ? shippingFeeFor(cart.subtotal) : 0

    // Kode TB-0042 diambil dari id, jadi id dipesan dulu dari sequence.
    const { rows } = await db.query(
      `with n as (select nextval(pg_get_serial_sequence('orders', 'id')) as id)
       insert into orders (id, code, user_id, status, fulfillment, price_tier, subtotal, shipping_fee, total,
         recipient_name, recipient_phone, note, delivery_address, delivery_lat, delivery_lng, distance_km, pay_before)
       overriding system value
       select n.id, 'TB-' || lpad(n.id::text, 4, '0'), $1, 'awaiting_payment', $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11, $12, $13, now() + make_interval(mins => $14)
       from n returning id`,
      [
        req.user.id, fulfillment, tierOf(req.user), cart.subtotal, shipping, cart.subtotal + shipping,
        recipient_name, normalizePhone(recipient_phone), note,
        fulfillment === 'delivery' ? address : null,
        fulfillment === 'delivery' ? lat : null,
        fulfillment === 'delivery' ? lng : null,
        distance, PAYMENT_WINDOW_MINUTES,
      ],
    )
    const orderId = rows[0].id
    await db.query(
      `insert into order_items (order_id, product_id, code, name, unit, price, qty, subtotal)
       select $1, x.product_id, x.code, x.name, x.unit, x.price, x.qty, x.subtotal
       from jsonb_to_recordset($2) as x(product_id bigint, code text, name text, unit text, price int, qty int, subtotal int)`,
      [
        orderId,
        JSON.stringify(cart.items.map((i) => ({ ...i.product, product_id: i.product.id, qty: i.qty, subtotal: i.subtotal }))),
      ],
    )
    await reserveStock(db, orderId)
    await db.query(`insert into order_events (order_id, status) values ($1, 'awaiting_payment')`, [orderId])
    await db.query(`insert into notifications (type, order_id) values ('new_order', $1)`, [orderId])
    return orderId
  })
  res.status(201).json(await getOrder(id, req.user.id))
}

export async function listMyOrders(req, res) {
  const { group, page, limit } = req.query
  await expireOverdue()
  // group=done: selesai atau kedaluwarsa; group lain: pesanan yang masih berjalan.
  const where = `o.user_id = $1 and (o.status in ('completed', 'expired', 'cancelled')) = ($2 = 'done')`
  // total dari query terpisah: count(*) over () bernilai 0 di halaman setelah halaman terakhir.
  const [items, count] = await Promise.all([
    query(
      `select o.*,
         (select count(*)::int from order_items i where i.order_id = o.id) as item_count,
         (select jsonb_agg(e order by e.created_at, e.id) from order_events e where e.order_id = o.id) as events
       from orders o
       where ${where}
       order by o.created_at desc, o.id desc limit $3 offset $4`,
      [req.user.id, group, limit, (page - 1) * limit],
    ),
    query(`select count(*)::int as total from orders o where ${where}`, [req.user.id, group]),
  ])
  res.json({ items: items.rows.map(toOrderSummary), page, limit, total: count.rows[0].total })
}

// "Pesan lagi": harga dan stok terkini; produk yang sudah disembunyikan/dihapus dilewati.
export async function lastOrder(req, res) {
  const { rows } = await query(
    `select id, code, created_at from orders where user_id = $1 and status = 'completed' order by created_at desc, id desc limit 1`,
    [req.user.id],
  )
  const order = rows[0]
  if (!order) return res.sendStatus(204)
  const items = await query(
    `select ${PRODUCT_COLUMNS}, i.qty from order_items i
     join products p on p.id = i.product_id join categories c on c.id = p.category_id
     where i.order_id = $1 and p.is_active order by i.name`,
    [order.id],
  )
  res.json({
    id: order.id,
    code: order.code,
    created_at: toStoreTime(order.created_at),
    items: items.rows.map((r) => ({ product: toProduct(r, req.user), qty: r.qty })),
  })
}

export async function getMyOrder(req, res) {
  await expireOverdue()
  const order = await getOrder(req.params.id, req.user.id)
  if (!order) throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.')
  res.json(order)
}

const PROOF_ACCEPTED = ['awaiting_payment', 'payment_rejected']
const RESTOCK_FAILED = 'Stok beberapa barang sudah habis dipesan pembeli lain. Jangan transfer dulu; kalau sudah transfer, hubungi toko lewat WhatsApp.'

function assertAcceptsProof(order) {
  if (!order) throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.')
  if (order.status === 'expired' || (order.status === 'awaiting_payment' && order.pay_before && new Date(order.pay_before) <= new Date())) {
    throw new AppError(409, 'ORDER_EXPIRED', 'Batas bayar sudah lewat. Silakan buat pesanan baru.')
  }
  if (!PROOF_ACCEPTED.includes(order.status)) throw new AppError(409, 'INVALID_STATUS', 'Pesanan ini tidak sedang menunggu bukti bayar.')
}

export async function uploadPaymentProof(req, res) {
  const { id } = req.params
  await expireOverdue()
  const preCheck = await query('select id, status, pay_before from orders where id = $1 and user_id = $2', [id, req.user.id])
  // Dicek sebelum mengunggah supaya file tidak tersimpan untuk pesanan yang menolak bukti.
  assertAcceptsProof(preCheck.rows[0])
  const path = `orders/${id}/${randomUUID()}.${req.file.ext}`
  await uploadObject(env.STORAGE_BUCKET_PROOFS, path, req.file.bytes, req.file.type)
  try {
    await tx(async (db) => {
      // Dicek ulang dengan kunci baris: status/batas bayar bisa berubah selama file diunggah.
      const { rows } = await db.query('select id, status, pay_before from orders where id = $1 and user_id = $2 for update', [id, req.user.id])
      assertAcceptsProof(rows[0])
      // Stok dilepas saat ditolak, jadi unggah ulang menahannya lagi.
      if (rows[0].status === 'payment_rejected') await reserveStock(db, id, RESTOCK_FAILED)
      await db.query('insert into payment_proofs (order_id, image_path) values ($1, $2)', [id, path])
      await db.query(`update orders set status = 'awaiting_verification' where id = $1`, [id])
      await db.query(`insert into order_events (order_id, status) values ($1, 'awaiting_verification')`, [id])
    })
  } catch (err) {
    await deleteObject(env.STORAGE_BUCKET_PROOFS, path).catch(() => {})
    throw err
  }
  await notifyOwnerProof(id)
  res.json(await getOrder(id, req.user.id))
}

// Hanya sebelum bukti diterima. Stok pesanan menunggu bayar dikembalikan; payment_rejected sudah dikembalikan saat ditolak.
export async function cancelMyOrder(req, res) {
  const { id } = req.params
  await expireOverdue()
  await tx(async (db) => {
    const { rows } = await db.query('select status from orders where id = $1 and user_id = $2 for update', [id, req.user.id])
    if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.')
    if (!PROOF_ACCEPTED.includes(rows[0].status)) throw new AppError(409, 'INVALID_STATUS', 'Pesanan ini tidak bisa dibatalkan lagi.')
    if (rows[0].status === 'awaiting_payment') await releaseStock(db, [id])
    await db.query(`update orders set status = 'cancelled' where id = $1`, [id])
    await db.query(`insert into order_events (order_id, status) values ($1, 'cancelled')`, [id])
    // Pemilik tidak perlu menindaklanjuti pesanan yang dibatalkan.
    await db.query('update notifications set read_at = now() where order_id = $1 and read_at is null', [id])
  })
  res.json(await getOrder(id, req.user.id))
}
