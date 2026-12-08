import { createHash, randomBytes } from 'node:crypto'
import { query, tx } from '../config/db.js'
import { env } from '../config/env.js'
import { sendMail } from '../lib/mail.js'

const sha256 = (token) => createHash('sha256').update(token).digest('hex')

export async function sendVerification(userId, email) {
  const recent = await query(
    "select count(*)::int as n from email_verifications where email = $1 and created_at > now() - interval '1 hour'",
    [email],
  )
  if (recent.rows[0].n >= 3) return console.log('Email konfirmasi dilewati: batas per alamat')
  const token = randomBytes(32).toString('base64url')
  const { rows } = await query(
    `insert into email_verifications (user_id, email, token_hash, expires_at)
     values ($1, $2, $3, now() + interval '24 hours') returning (select name from users where id = $1) as name`,
    [userId, email, sha256(token)],
  )
  await sendMail({
    to: email,
    subject: 'Konfirmasi email Tera Bulen',
    text:
      `Halo ${rows[0].name},\n\nTekan tautan berikut untuk mengonfirmasi email ini. Setelah itu kabar status pesanan dikirim ke sini dan email ini bisa dipakai untuk masuk.\n\n` +
      `${env.WEB_ORIGIN}/konfirmasi-email?token=${token}\n\n` +
      'Tautan berlaku 24 jam. Kalau Anda tidak mendaftar di Tera Bulen, abaikan email ini.\n\nTera Bulen · Email otomatis, tidak perlu dibalas.',
  })
}

// Token terikat pada alamat saat dibuat: setelah email diganti, token lama otomatis tidak cocok.
export async function confirmEmail(token) {
  try {
    return await tx(async (db) => {
      const { rows } = await db.query(
        `select v.id, v.user_id, v.email from email_verifications v join users u on u.id = v.user_id
         where v.token_hash = $1 and v.used_at is null and v.expires_at > now() and v.email = u.email
         for update of v, u`,
        [sha256(token)],
      )
      if (!rows[0]) return { error: 'INVALID_TOKEN' }
      // Syarat email diulang supaya alamat yang berubah sejak token dibuat tidak ikut terkonfirmasi.
      const updated = await db.query('update users set email_verified_at = now() where id = $1 and email = $2', [rows[0].user_id, rows[0].email])
      if (!updated.rowCount) return { error: 'INVALID_TOKEN' }
      await db.query('update email_verifications set used_at = now() where id = $1', [rows[0].id])
      return { ok: true }
    })
  } catch (err) {
    // tx sudah rollback, jadi token tetap belum terpakai.
    if (err.code === '23505') return { error: 'EMAIL_TAKEN' }
    throw err
  }
}

// Detik tersisa sebelum boleh kirim ulang, 0 bila boleh.
export async function resendWait(userId) {
  const { rows } = await query(
    `select ceil(extract(epoch from max(created_at) + interval '60 seconds' - now()))::int as wait
     from email_verifications where user_id = $1`,
    [userId],
  )
  return Math.max(rows[0].wait ?? 0, 0)
}
