import { query } from '../config/db.js'
import { toStoreTime } from '../lib/time.js'
import { expireOverdue, toAdminOrderRow } from '../services/orders.js'
import { ADMIN_PRODUCT_COLUMNS, toAdminProduct } from '../services/products.js'
import { getTopProducts } from './catalog.js'

export async function getDashboard(req, res) {
  await expireOverdue()
  const [pendingOrders, lowStock, topProducts, counts] = await Promise.all([
    query(
      `select o.*, u.name as customer_name, u.shop_name,
         (select count(*)::int from order_items i where i.order_id = o.id) as item_count,
         (select coalesce(array_agg(i.name order by i.name), '{}') from order_items i where i.order_id = o.id) as item_names,
         (select coalesce(jsonb_agg(e order by e.created_at, e.id), '[]') from order_events e where e.order_id = o.id) as events
       from orders o join users u on u.id = o.user_id
       where o.status = 'awaiting_verification'
       order by o.created_at desc, o.id desc`,
    ),
    query(
      `select ${ADMIN_PRODUCT_COLUMNS}
       from products p join categories c on c.id = p.category_id
       where p.is_active and p.stock <= p.low_stock_threshold
       order by p.stock asc, p.id asc
       limit 5`,
    ),
    getTopProducts({ limit: 5, user: req.user }),
    query(
      `select
         (select count(*)::int from wholesale_applications where status = 'pending') as pending_wholesale_count,
         (select count(*)::int from notifications where read_at is null) as unread_count`,
    ),
  ])

  res.json({
    pending_verification: pendingOrders.rows.map(toAdminOrderRow),
    low_stock: lowStock.rows.map(toAdminProduct),
    top_products: topProducts,
    pending_wholesale_count: counts.rows[0].pending_wholesale_count,
    unread_count: counts.rows[0].unread_count,
  })
}

export async function notificationCount(req, res) {
  await expireOverdue()
  const { rows } = await query(
    `select
       (select count(*)::int from notifications where read_at is null) as unread_count,
       (select count(*)::int from orders where status = 'awaiting_verification') as pending_verification,
       (select count(*)::int from wholesale_applications where status = 'pending') as pending_wholesale,
       (select max(created_at) from notifications) as latest_at`,
  )
  const r = rows[0]
  res.json({
    unread_count: r.unread_count,
    pending_verification: r.pending_verification,
    pending_wholesale: r.pending_wholesale,
    latest_at: toStoreTime(r.latest_at),
  })
}

export async function listNotifications(req, res) {
  const { limit } = req.query
  const { rows } = await query(
    `select n.id, n.type, n.order_id, o.code as order_code, n.application_id,
            coalesce(ou.name, wu.name, '') as customer_name,
            o.total, n.created_at, (n.read_at is not null) as read
     from notifications n
     left join orders o on o.id = n.order_id
     left join users ou on ou.id = o.user_id
     left join wholesale_applications w on w.id = n.application_id
     left join users wu on wu.id = w.user_id
     order by n.created_at desc, n.id desc
     limit $1`,
    [limit],
  )
  res.json(
    rows.map((r) => ({
      id: r.id,
      type: r.type,
      order_id: r.order_id,
      order_code: r.order_code,
      application_id: r.application_id,
      customer_name: r.customer_name,
      total: r.total,
      created_at: toStoreTime(r.created_at),
      read: r.read,
    })),
  )
}

export async function readNotifications(req, res) {
  const ids = req.body?.ids
  if (Array.isArray(ids) && ids.length > 0) {
    await query('update notifications set read_at = now() where id = any($1) and read_at is null', [ids])
  } else {
    await query('update notifications set read_at = now() where read_at is null')
  }
  res.sendStatus(204)
}
