import { query } from '../config/db.js'
import { env } from '../config/env.js'
import { sendMail } from '../lib/mail.js'

const FOOTER = '\n\nTera Bulen · Email otomatis, tidak perlu dibalas.'
const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(n)}`

// Disalin dari apps/web/src/pages/Orders.jsx (REJECT_TEXT).
const REJECT_TEXT = {
  amount_mismatch: 'Nominal transfer tidak sesuai',
  unreadable: 'Foto bukti tidak terbaca',
  not_received: 'Pembayaran belum masuk',
  insufficient_stock: 'Stok barang tidak mencukupi',
  other: 'Ditolak oleh toko',
}

// Email hanya pelengkap: kegagalan apa pun dicatat tanpa alamat penerima dan tidak menggagalkan request.
async function safely(label, fn) {
  try {
    await fn()
  } catch (err) {
    console.error(`Notifikasi ${label} gagal:`, err.message)
  }
}

const send = (to, subject, body) => sendMail({ to, subject, text: body + FOOTER })

export const notifyOwnerProof = (orderId) =>
  safely('bukti bayar', async () => {
    const { rows } = await query('select o.code, o.total, u.name from orders o join users u on u.id = o.user_id where o.id = $1', [orderId])
    const o = rows[0]
    if (!o) return
    await send(
      env.OWNER_NOTIFY_EMAIL,
      `Bukti bayar masuk: ${o.code}`,
      `${o.name} mengirim bukti bayar ${rupiah(o.total)}. Cek dan putuskan di ${env.WEB_ORIGIN}/dashboard-pemilik`,
    )
  })

export const notifyOwnerApplication = (applicationId) =>
  safely('pengajuan warung', async () => {
    const { rows } = await query('select w.shop_name, u.name from wholesale_applications w join users u on u.id = w.user_id where w.id = $1', [applicationId])
    const a = rows[0]
    if (!a) return
    await send(
      env.OWNER_NOTIFY_EMAIL,
      `Pengajuan akun warung: ${a.shop_name}`,
      `${a.name} mengajukan akun warung untuk ${a.shop_name}. Tinjau di ${env.WEB_ORIGIN}/dashboard-pemilik`,
    )
  })

const ORDER_MAIL = {
  processing: (o) => [`Pembayaran diterima: ${o.code}`, `Pembayaran ${rupiah(o.total)} sudah kami terima. Pesanan sedang disiapkan.`],
  payment_rejected: (o) => [
    `Pembayaran ditolak: ${o.code}`,
    [
      `Alasan: ${REJECT_TEXT[o.reason] ?? REJECT_TEXT.other}`,
      o.message,
      'Pesanan ini dibatalkan. Untuk memesan lagi, masukkan barang ke keranjang dan buat pesanan baru. Kalau sudah transfer, hubungi toko lewat WhatsApp.',
    ].filter(Boolean).join('\n'),
  ],
  out_for_delivery: (o) => [`Pesanan sedang diantar: ${o.code}`, 'Pesanan sedang dalam perjalanan ke alamat Anda.'],
  ready_for_pickup: (o) => [`Pesanan siap diambil: ${o.code}`, 'Pesanan bisa diambil di toko, buka 07.00–18.00.'],
}

export const notifyCustomerOrder = (orderId) =>
  safely('pesanan', async () => {
    const { rows } = await query(
      `select o.id, o.code, o.total, o.status, case when u.email_verified_at is not null then u.email end as email, e.reason, e.message
       from orders o join users u on u.id = o.user_id
       left join lateral (select reason, message from order_events
         where order_id = o.id and status = 'payment_rejected' order by created_at desc, id desc limit 1) e on true
       where o.id = $1`,
      [orderId],
    )
    const o = rows[0]
    const build = o && ORDER_MAIL[o.status]
    if (!build || !o.email) return
    const [subject, body] = build(o)
    await send(o.email, subject, `${body}\n\nLihat pesanan: ${env.WEB_ORIGIN}/pesanan/${o.id}`)
  })

export const notifyCustomerApplication = (applicationId) =>
  safely('keputusan warung', async () => {
    const { rows } = await query(
      'select w.status, w.rejection_message, case when u.email_verified_at is not null then u.email end as email from wholesale_applications w join users u on u.id = w.user_id where w.id = $1',
      [applicationId],
    )
    const a = rows[0]
    if (!a?.email) return
    if (a.status === 'approved') {
      await send(a.email, 'Akun warung disetujui', `Mulai sekarang Anda melihat harga warung di ${env.WEB_ORIGIN}/katalog`)
    } else if (a.status === 'rejected') {
      const body = [a.rejection_message, 'Hubungi toko lewat WhatsApp untuk informasi lebih lanjut.'].filter(Boolean).join('\n')
      await send(a.email, 'Pengajuan akun warung ditolak', body)
    }
  })
