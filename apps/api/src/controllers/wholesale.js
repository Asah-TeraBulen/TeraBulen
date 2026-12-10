import { likePattern, query, tx } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { toStoreTime } from '../lib/time.js'
import { notifyCustomerApplication, notifyOwnerApplication } from '../services/notify.js'
import { getUser, toApplication } from '../services/users.js'

const latestApplication = (userId, db = { query }) =>
  db
    .query('select * from wholesale_applications where user_id = $1 order by submitted_at desc, id desc limit 1', [userId])
    .then((r) => r.rows[0])

export async function getMyApplication(req, res) {
  const app = await latestApplication(req.user.id)
  if (!app) throw new AppError(404, 'NOT_FOUND', 'Belum ada pengajuan akun warung.')
  res.json(toApplication(app))
}

const APPLICATION_EXISTS = () =>
  new AppError(409, 'APPLICATION_EXISTS', 'Pengajuan akun warung sudah ada. Tunggu keputusan pemilik toko.')

export async function apply(req, res) {
  const { shop_name, shop_address, note } = req.body
  const app = await tx(async (db) => {
    const last = await latestApplication(req.user.id, db)
    // Akun yang sudah wholesale atau masih punya pengajuan pending tidak boleh mengajukan lagi.
    if (req.user.price_tier === 'wholesale' || last?.status === 'pending') {
      throw APPLICATION_EXISTS()
    }
    const { rows } = await db
      .query(
        `insert into wholesale_applications (user_id, shop_name, shop_address, note) values ($1, $2, $3, $4) returning *`,
        [req.user.id, shop_name, shop_address, note],
      )
      .catch((err) => {
        // Dua kiriman bersamaan: indeks unik pending menolak yang kedua.
        throw err.code === '23505' ? APPLICATION_EXISTS() : err
      })
    await db.query('update users set shop_name = $2 where id = $1', [req.user.id, shop_name])
    await db.query(`insert into notifications (type, application_id) values ('wholesale_application', $1)`, [rows[0].id])
    return rows[0]
  })
  await notifyOwnerApplication(app.id)
  res.status(201).json(toApplication(app))
}

const ADMIN_COLUMNS = `w.*, u.name as customer_name, u.phone as customer_phone, u.created_at as customer_created_at,
  (select count(*)::int from orders o where o.user_id = u.id and o.status = 'completed') as order_count`

const toAdminApplication = (r) => ({
  ...toApplication(r),
  customer: {
    id: r.user_id,
    name: r.customer_name,
    phone: r.customer_phone,
    created_at: toStoreTime(r.customer_created_at),
    order_count: r.order_count,
  },
})

const getAdminApplication = async (id, db = { query }) => {
  const { rows } = await db.query(
    `select ${ADMIN_COLUMNS} from wholesale_applications w join users u on u.id = w.user_id where w.id = $1`,
    [id],
  )
  return rows[0] && toAdminApplication(rows[0])
}

export async function adminList(req, res) {
  const { status, q, page, limit } = req.query
  const params = [status, likePattern(q)]
  const from = `from wholesale_applications w join users u on u.id = w.user_id
       where w.status = $1 and ($2::text is null or u.name ilike $2 or w.shop_name ilike $2 or u.phone ilike $2)`
  const [items, total, counts] = await Promise.all([
    query(
      `select ${ADMIN_COLUMNS} ${from}
       order by w.submitted_at desc, w.id desc limit $3 offset $4`,
      [...params, limit, (page - 1) * limit],
    ),
    query(`select count(*)::int as total ${from}`, params),
    query(
      `select count(*) filter (where status = 'pending')::int as pending,
              count(*) filter (where status = 'approved')::int as approved,
              count(*) filter (where status = 'rejected')::int as rejected
       from wholesale_applications`,
    ),
  ])
  res.json({
    items: items.rows.map(toAdminApplication),
    page,
    limit,
    total: total.rows[0].total,
    counts: counts.rows[0],
  })
}

// Hanya pengajuan pending yang bisa diputuskan; approve sekaligus menaikkan price_tier pembeli.
async function decide(id, status, message) {
  return tx(async (db) => {
    const { rows } = await db.query(
      `update wholesale_applications set status = $2, rejection_message = $3, decided_at = now()
       where id = $1 and status = 'pending' returning user_id, shop_name`,
      [id, status, message],
    )
    if (!rows[0]) {
      const exists = await db.query('select 1 from wholesale_applications where id = $1', [id])
      if (!exists.rows[0]) throw new AppError(404, 'NOT_FOUND', 'Pengajuan tidak ditemukan.')
      throw new AppError(409, 'INVALID_STATUS', 'Pengajuan ini sudah diputuskan sebelumnya.')
    }
    if (status === 'approved') {
      await db.query(`update users set price_tier = 'wholesale', shop_name = $2 where id = $1`, [rows[0].user_id, rows[0].shop_name])
    }
    await db.query('update notifications set read_at = now() where application_id = $1 and read_at is null', [id])
    return getAdminApplication(id, db)
  })
}

export async function adminApprove(req, res) {
  const app = await decide(req.params.id, 'approved', null)
  await notifyCustomerApplication(app.id)
  res.json(app)
}

export async function adminReject(req, res) {
  const app = await decide(req.params.id, 'rejected', req.body.message)
  await notifyCustomerApplication(app.id)
  res.json(app)
}

export async function adminSetPriceTier(req, res) {
  const { rowCount } = await query(`update users set price_tier = $2 where id = $1 and role = 'customer'`, [
    req.params.id,
    req.body.price_tier,
  ])
  if (!rowCount) throw new AppError(404, 'NOT_FOUND', 'Pembeli tidak ditemukan.')
  res.json(await getUser(req.params.id))
}
