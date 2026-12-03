import { tx } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { getAdminOrder } from '../services/orders.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.')

// Kunci baris pesanan dan pastikan sedang menunggu verifikasi.
async function lockAwaitingVerification(db, id) {
  const { rows } = await db.query('select status from orders where id = $1 for update', [id])
  if (!rows[0]) throw notFound()
  if (rows[0].status !== 'awaiting_verification') {
    throw new AppError(409, 'INVALID_STATUS', 'Pesanan ini tidak sedang menunggu verifikasi pembayaran.')
  }
}

export async function getOrder(req, res) {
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
  res.json(await getAdminOrder(id))
}
