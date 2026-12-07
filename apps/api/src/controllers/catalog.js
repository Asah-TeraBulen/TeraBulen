import { query } from '../config/db.js'
import {
  DELIVERY_RADIUS_KM,
  FREE_SHIPPING_MIN,
  PAYMENT_WINDOW_MINUTES,
  SHIPPING_FEE,
  STORE_TIMEZONE,
} from '../config/rules.js'
import { AppError } from '../lib/errors.js'
import { toStoreTime } from '../lib/time.js'
import { PRODUCT_COLUMNS, tierOf, toProduct } from '../services/products.js'

export async function getStore(req, res) {
  const { rows } = await query('select * from store where id = 1')
  const s = rows[0]
  if (!s) throw new AppError(404, 'NOT_FOUND', 'Data toko belum diisi.')
  const store = {
    name: s.name,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    whatsapp: s.whatsapp,
    opening_hours: s.opening_hours,
    is_open_now: isOpenNow(s.opening_hours, new Date()),
    qris_image_url: s.qris_image_url,
    qris_merchant_name: s.qris_merchant_name,
    delivery_radius_km: DELIVERY_RADIUS_KM,
    free_shipping_min: FREE_SHIPPING_MIN,
    shipping_fee: SHIPPING_FEE,
    payment_window_minutes: PAYMENT_WINDOW_MINUTES,
  }
  if (s.tagline) store.tagline = s.tagline
  res.json(store)
}

// Jam buka dibaca di zona toko, bukan zona server.
export function isOpenNow(openingHours, now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: STORE_TIMEZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday)
  const time = `${parts.hour}:${parts.minute}`
  const today = openingHours.find((h) => h.day === day)
  return Boolean(today && !today.closed && today.open <= time && time < today.close)
}

export async function listCategories(req, res) {
  const { rows } = await query(
    `select c.id, c.code, c.name, count(p.id)::int as product_count
     from categories c left join products p on p.category_id = c.id and p.is_active
     group by c.id order by c.name`,
  )
  res.json(rows)
}

export async function listProducts(req, res) {
  const { q, category, sort, available, page, limit } = req.query
  const price = tierOf(req.user) === 'wholesale' ? 'p.wholesale_price' : 'p.retail_price'
  const orderBy = {
    popular: 'p.ipos_sold_total desc, p.name',
    name: 'p.name',
    price_asc: `${price}, p.name`,
    price_desc: `${price} desc, p.name`,
  }[sort]
  const where = `p.is_active
    and ($1::text is null or p.name ilike $1 or p.ipos_name ilike $1)
    and ($2::bigint is null or p.category_id = $2)
    and (not $3 or p.stock > 0)`
  // % dan _ dari pembeli di-escape supaya dicari sebagai huruf biasa, bukan wildcard ILIKE.
  const params = [q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null, category ?? null, available ?? false]
  // p.id di akhir ORDER BY: urutan tetap antarhalaman bila nilai sort sama.
  const [items, count] = await Promise.all([
    query(
      `select ${PRODUCT_COLUMNS} from products p join categories c on c.id = p.category_id
       where ${where} order by ${orderBy}, p.id limit $4 offset $5`,
      [...params, limit, (page - 1) * limit],
    ),
    query(`select count(*)::int as total from products p where ${where}`, params),
  ])
  res.json({ items: items.rows.map((r) => toProduct(r, req.user)), page, limit, total: count.rows[0].total })
}

export async function getProduct(req, res) {
  const { rows } = await query(
    `select ${PRODUCT_COLUMNS} from products p join categories c on c.id = p.category_id
     where p.id = $1 and p.is_active`,
    [req.params.id],
  )
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Produk tidak ditemukan.')
  res.json(toProduct(rows[0], req.user))
}

export async function getTopProducts({ limit = 6, days, user } = {}) {
  if (days != null) {
    const { rows } = await query(
      `select ${PRODUCT_COLUMNS}, sum(oi.qty)::int as sold_qty
       from order_items oi
       join orders o on o.id = oi.order_id
       join products p on p.id = oi.product_id
       join categories c on c.id = p.category_id
       where p.is_active and o.status = 'completed' and o.created_at >= now() - make_interval(days => $2)
       group by p.id, c.name
       order by sold_qty desc, p.id
       limit $1`,
      [limit, days],
    )
    if (rows.length > 0) {
      return {
        period_days: days,
        source: 'web_orders',
        generated_at: toStoreTime(new Date()),
        items: rows.map((r) => ({ ...toProduct(r, user), sold_qty: r.sold_qty })),
      }
    }
  }

  // Cek apakah sudah ada pesanan web completed di 30 hari terakhir (v_top_products).
  const { rows: webCount } = await query(
    `select exists(select 1 from orders where status = 'completed' and created_at >= now() - interval '30 days') as has_web`,
  )
  if (webCount[0].has_web) {
    const { rows } = await query(
      `select ${PRODUCT_COLUMNS}, sum(v.sold_qty)::int as sold_qty
       from v_top_products v
       join products p on p.id = v.product_id
       join categories c on c.id = p.category_id
       where p.is_active
       group by p.id, c.name
       having sum(v.sold_qty) > 0
       order by sold_qty desc, p.id
       limit $1`,
      [limit],
    )
    return {
      period_days: 30,
      source: 'combined',
      generated_at: toStoreTime(new Date()),
      items: rows.map((r) => ({ ...toProduct(r, user), sold_qty: r.sold_qty })),
    }
  }

  const { rows } = await query(
    `select ${PRODUCT_COLUMNS}, p.ipos_sold_total as sold_qty
     from products p join categories c on c.id = p.category_id
     where p.is_active and p.ipos_sold_total > 0
     order by p.ipos_sold_total desc, p.id limit $1`,
    [limit],
  )
  return {
    period_days: null,
    source: 'ipos_history',
    generated_at: toStoreTime(new Date()),
    items: rows.map((r) => ({ ...toProduct(r, user), sold_qty: r.sold_qty })),
  }
}

export async function topProducts(req, res) {
  res.json(await getTopProducts({ limit: req.query.limit, days: req.query.days, user: req.user }))
}
