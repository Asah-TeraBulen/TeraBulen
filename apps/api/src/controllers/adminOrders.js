import { query, tx } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { notifyCustomerOrder } from '../services/notify.js'
import { expireOverdue, getAdminOrder, toAdminOrderRow } from '../services/orders.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.')

async function lockAwaitingVerification(db, id) {
  const { rows } = await db.query('select status from orders where id = $1 for update', [id])
  if (!rows[0]) throw notFound()
  if (rows[0].status !== 'awaiting_verification') {
    throw new AppError(409, 'INVALID_STATUS', 'Pesanan ini tidak sedang menunggu verifikasi pembayaran.')
  }
}

const STATUS_FILTERS = {
  all: 'true',
  awaiting_verification: `o.status = 'awaiting_verification'`,
  processing: `o.status in ('processing', 'out_for_delivery', 'ready_for_pickup')`,
  completed: `o.status = 'completed'`,
  rejected: `o.status = 'payment_rejected'`,
}

export async function listOrders(req, res) {
  const { status, q, page, limit } = req.query
  await expireOverdue()
  const search = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null
  const where = `${STATUS_FILTERS[status]} and ($1::text is null or o.code ilike $1 or u.name ilike $1 or u.shop_name ilike $1)`
  const [items, totalRow, counts] = await Promise.all([
    query(
      `select o.*, u.name as customer_name, u.shop_name,
         (select count(*)::int from order_items i where i.order_id = o.id) as item_count,
         (select coalesce(array_agg(i.name order by i.name), '{}') from order_items i where i.order_id = o.id) as item_names,
         (select coalesce(jsonb_agg(e order by e.created_at, e.id), '[]') from order_events e where e.order_id = o.id) as events
       from orders o join users u on u.id = o.user_id
       where ${where}
       order by o.created_at desc, o.id desc limit $2 offset $3`,
      [search, limit, (page - 1) * limit],
    ),
    query(`select count(*)::int as total from orders o join users u on u.id = o.user_id where ${where}`, [search]),
    query(
      `select count(*)::int as all,
              count(*) filter (where status = 'awaiting_verification')::int as awaiting_verification,
              count(*) filter (where status in ('processing', 'out_for_delivery', 'ready_for_pickup'))::int as processing,
              count(*) filter (where status = 'completed')::int as completed,
              count(*) filter (where status = 'payment_rejected')::int as rejected
       from orders`,
    ),
  ])
  res.json({
    items: items.rows.map(toAdminOrderRow),
    page,
    limit,
    total: totalRow.rows[0].total,
    counts: counts.rows[0],
  })
}

export async function getOrder(req, res) {
  await expireOverdue()
  const order = await getAdminOrder(req.params.id)
  if (!order) throw notFound()
  res.json(order)
}

// Stok dipotong hanya di sini, dalam satu transaksi dengan perubahan status.
export async function verify(req, res) {
  const { id } = req.params
  await tx(async (db) => {
    await lockAwaitingVerification(db, id)
    // Baris produk dikunci berurutan id supaya dua verifikasi bersamaan tidak saling menunggu (deadlock).
    const { rows } = await db.query(
      `select p.id as product_id, i.name, i.qty, p.stock as current_stock
       from order_items i join products p on p.id = i.product_id
       where i.order_id = $1 order by p.id for update of p`,
      [id],
    )
    const short = rows.filter((r) => r.current_stock < r.qty)
    if (short.length) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', 'Stok beberapa barang tidak cukup. Tolak pembayaran dengan alasan stok tidak mencukupi.', undefined, short)
    }
    await db.query(
      `update products p set stock = p.stock - i.qty, updated_at = now() from order_items i where i.order_id = $1 and i.product_id = p.id`,
      [id],
    )
    await db.query(`update orders set status = 'processing' where id = $1`, [id])
    await db.query(`insert into order_events (order_id, status) values ($1, 'processing')`, [id])
    await db.query('update notifications set read_at = now() where order_id = $1 and read_at is null', [id])
  })
  await notifyCustomerOrder(id)
  res.json(await getAdminOrder(id))
}

export async function reject(req, res) {
  const { id } = req.params
  const { reason, message } = req.body
  await tx(async (db) => {
    await lockAwaitingVerification(db, id)
    await db.query(`update orders set status = 'payment_rejected' where id = $1`, [id])
    await db.query(`insert into order_events (order_id, status, reason, message) values ($1, 'payment_rejected', $2, $3)`, [id, reason, message])
    await db.query('update notifications set read_at = now() where order_id = $1 and read_at is null', [id])
  })
  await notifyCustomerOrder(id)
  res.json(await getAdminOrder(id))
}

function isAllowedTransition(current, fulfillment, next) {
  if (current === 'processing') {
    return (fulfillment === 'delivery' && next === 'out_for_delivery') || (fulfillment === 'pickup' && next === 'ready_for_pickup')
  }
  if (current === 'out_for_delivery' || current === 'ready_for_pickup') {
    return next === 'completed'
  }
  return false
}

export async function setStatus(req, res) {
  const { id } = req.params
  const { status } = req.body
  await tx(async (db) => {
    const { rows } = await db.query('select status, fulfillment from orders where id = $1 for update', [id])
    if (!rows[0]) throw notFound()
    if (!isAllowedTransition(rows[0].status, rows[0].fulfillment, status)) {
      throw new AppError(409, 'INVALID_TRANSITION', 'Tahap pesanan tidak dapat dipindahkan ke status tersebut.')
    }
    await db.query('update orders set status = $2 where id = $1', [id, status])
    await db.query('insert into order_events (order_id, status) values ($1, $2)', [id, status])
  })
  await notifyCustomerOrder(id)
  res.json(await getAdminOrder(id))
}
