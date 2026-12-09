import { timingSafeEqual } from 'node:crypto'
import { query } from '../config/db.js'
import { env } from '../config/env.js'

// Rewrite Vercel meneruskan X-Forwarded-For kiriman pembeli apa adanya, jadi lewat Vercel req.ip bisa dipalsukan.
// Vercel menempelkan x-proxy-secret (vercel.json, op set = header palsu ditimpa); hanya bila cocok, IP diambil dari
// header IP milik Vercel. Selain itu (request langsung ke Render) req.ip dari TRUST_PROXY_HOPS sudah benar.
export function clientIp(req) {
  const secret = Buffer.from(req.get('x-proxy-secret') ?? '')
  const expected = Buffer.from(env.PROXY_SECRET ?? '')
  if (expected.length && secret.length === expected.length && timingSafeEqual(secret, expected)) {
    const ip = (req.get('x-vercel-forwarded-for') ?? req.get('x-real-ip') ?? '').split(',')[0].trim()
    if (ip) return ip
  }
  return req.ip
}

// Batas percobaan login gagal, disimpan di tabel login_attempts supaya semua instance server berbagi hitungan.
// pair: per (IP, akun), supaya orang lain yang tahu nomor pemilik tidak bisa mengunci pemilik dari HP-nya sendiri.
// account: per akun dari IP mana pun, menahan tebakan yang disebar ke banyak IP. Jauh di atas pair, jadi akun
// hanya terkunci untuk semua orang kalau benar-benar sedang diserang.
export const LIMITS = {
  pair: { max: 5, windowMs: 15 * 60_000 },
  account: { max: 30, windowMs: 60 * 60_000 },
}

// identifier = nomor 62xxx atau email huruf kecil.
export const keysFor = (ip, identifier) => ({ pair: `pair:${ip}|${identifier}`, account: `account:${identifier}` })

// Sisa detik terkunci (yang paling lama), atau 0 kalau masih boleh mencoba.
export async function lockedFor(keys) {
  const { rows } = await query(
    `select coalesce(max(ceil(extract(epoch from reset_at - now()))), 0)::int as wait
     from login_attempts
     where ((key = $1 and count >= $2) or (key = $3 and count >= $4)) and reset_at > now()`,
    [keys.pair, LIMITS.pair.max, keys.account, LIMITS.account.max],
  )
  return Math.max(rows[0].wait, 0)
}

export async function recordFailure(keys) {
  for (const [name, key] of Object.entries(keys)) {
    await query(
      `insert into login_attempts (key, count, reset_at) values ($1, 1, now() + make_interval(secs => $2))
       on conflict (key) do update set
         count = case when login_attempts.reset_at <= now() then 1 else login_attempts.count + 1 end,
         reset_at = case when login_attempts.reset_at <= now() then excluded.reset_at else login_attempts.reset_at end`,
      [key, LIMITS[name].windowMs / 1000],
    )
  }
  // Sesekali buang baris yang sudah lama kedaluwarsa supaya tabel tidak terus membesar.
  if (Math.random() < 0.01) await query(`delete from login_attempts where reset_at < now() - interval '1 day'`)
}

// Hanya hitungan pair yang dihapus. Hitungan account tetap sampai kedaluwarsa: tebakan dari banyak IP tidak
// dihapus hanya karena pemilik akun berhasil masuk di sela-selanya.
export const clearFailures = (keys) => query('delete from login_attempts where key = $1', [keys.pair])
