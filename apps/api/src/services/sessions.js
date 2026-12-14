import { createHash, randomBytes } from 'node:crypto'
import { query, tx } from '../config/db.js'

const SESSION_DAYS = 30
const sha256 = (token) => createHash('sha256').update(token).digest('hex')

async function insertToken(db, userId, family, sessionExpiresAt) {
  const token = randomBytes(32).toString('base64url')
  const { rows } = await db.query(
    `insert into refresh_tokens (user_id, family, token_hash, session_expires_at)
     values ($1, coalesce($2::uuid, gen_random_uuid()), $3, coalesce($4::timestamptz, now() + make_interval(days => ${SESSION_DAYS})))
     returning session_expires_at`,
    [userId, family, sha256(token), sessionExpiresAt],
  )
  return { token, expiresAt: rows[0].session_expires_at }
}

export async function startSession(userId) {
  // Sesekali buang sesi yang sudah habis supaya tabel tidak terus membesar. Token yang dicabut tapi sesinya masih
  // berlaku tetap disimpan: dipakai untuk mengenali token curian (lihat rotateSession).
  if (Math.random() < 0.01) {
    await query(`delete from refresh_tokens where session_expires_at < now() - interval '1 day'`)
    await query(`delete from email_verifications where expires_at < now() - interval '1 day'`)
  }
  return insertToken({ query }, userId, null, null)
}

// Masa sesi tidak bertambah saat diputar. Token yang sudah dicabut dipakai lagi = kemungkinan dicuri, jadi seluruh family dicabut,
// kecuali masih dalam masa tenggang 15 detik dan family masih aktif (menghindari tab ganda saling mengeluarkan pengguna).
export function rotateSession(token) {
  return tx(async (db) => {
    const { rows } = await db.query(
      `select id, user_id, family, session_expires_at, revoked_at,
              session_expires_at <= now() as expired,
              (revoked_at is not null and revoked_at > now() - interval '15 seconds') as in_grace,
              exists(select 1 from refresh_tokens f where f.family = refresh_tokens.family and f.revoked_at is null) as family_active
       from refresh_tokens where token_hash = $1 for update`,
      [sha256(token)],
    )
    const row = rows[0]
    if (!row) return null
    if (row.revoked_at) {
      if (row.in_grace && row.family_active && !row.expired) {
        return { userId: row.user_id, ...(await insertToken(db, row.user_id, row.family, row.session_expires_at)) }
      }
      await db.query('update refresh_tokens set revoked_at = now() where family = $1 and revoked_at is null', [row.family])
      return null
    }
    await db.query('update refresh_tokens set revoked_at = now() where id = $1', [row.id])
    if (row.expired) return null
    return { userId: row.user_id, ...(await insertToken(db, row.user_id, row.family, row.session_expires_at)) }
  })
}

export async function endSession(token) {
  await query(
    `update refresh_tokens set revoked_at = now()
     where family = (select family from refresh_tokens where token_hash = $1) and revoked_at is null`,
    [sha256(token)],
  )
}
