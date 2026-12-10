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

// Batas request, disimpan di tabel login_attempts supaya semua instance server berbagi hitungan.
// pair: login gagal per (IP, akun), supaya orang lain yang tahu nomor pemilik tidak bisa mengunci pemilik dari HP-nya sendiri.
// account: login gagal per akun dari IP mana pun, menahan tebakan yang disebar ke banyak IP. Jauh di atas pair, jadi akun
// hanya terkunci untuk semua orang kalau benar-benar sedang diserang.
// register: daftar akun per IP, longgar karena banyak pembeli HP berbagi IP lewat CGNAT operator.
// chat: pesan ke asisten toko per akun, karena tiap pesan memanggil LLM berbayar.
export const LIMITS = {
  pair: { max: 5, windowMs: 15 * 60_000 },
  account: { max: 30, windowMs: 60 * 60_000 },
  register: { max: 10, windowMs: 60 * 60_000 },
  chat: { max: 30, windowMs: 10 * 60_000 },
}

// identifier = nomor 62xxx atau email huruf kecil.
export const keysFor = (ip, identifier) => ({ pair: `pair:${ip}|${identifier}`, account: `account:${identifier}` })

// Hitungan ditambah sebelum pekerjaan dijalankan (cek kata sandi, panggil AI), supaya request serentak tidak lolos bersama.
// Mengembalikan sisa detik terkunci (yang paling lama), atau 0 kalau boleh. Request yang ditolak tidak memakai jatah,
// jadi penyerang yang terus mencoba dari satu IP tidak ikut mendorong hitungan account.
export async function reserve(entries) {
  const keys = entries.map((e) => e.key)
  const { rows } = await query(
    `insert into login_attempts (key, count, reset_at)
     select key, 1, now() + make_interval(secs => secs)
     from unnest($1::text[], $2::float8[]) as t(key, secs)
     on conflict (key) do update set
       count = case when login_attempts.reset_at <= now() then 1 else login_attempts.count + 1 end,
       reset_at = case when login_attempts.reset_at <= now() then excluded.reset_at else login_attempts.reset_at end
     returning key, count, ceil(extract(epoch from reset_at - now()))::int as wait`,
    [keys, entries.map((e) => e.limit.windowMs / 1000)],
  )
  const max = new Map(entries.map((e) => [e.key, e.limit.max]))
  const wait = Math.max(0, ...rows.filter((r) => r.count > max.get(r.key)).map((r) => r.wait))
  // Satu kunci per statement: mengunci beberapa baris sekaligus dengan urutan berbeda dari insert di atas bisa deadlock.
  if (wait) for (const key of keys) await query('update login_attempts set count = greatest(count - 1, 0) where key = $1', [key])
  // Sesekali buang baris yang sudah lama kedaluwarsa supaya tabel tidak terus membesar.
  if (Math.random() < 0.01) await query(`delete from login_attempts where reset_at < now() - interval '1 day'`)
  return wait
}

// Login berhasil: hitungan pair dihapus, dan jatah account yang dipakai percobaan ini dikembalikan. Hitungan gagal
// sebelumnya di account tetap sampai kedaluwarsa: tebakan dari banyak IP tidak dihapus hanya karena pemilik berhasil masuk.
export async function refund(keys) {
  await query('delete from login_attempts where key = $1', [keys.pair])
  await query('update login_attempts set count = greatest(count - 1, 0) where key = $1', [keys.account])
}
