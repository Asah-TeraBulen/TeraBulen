import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import jwt from 'jsonwebtoken'
import { query } from '../config/db.js'
import { env } from '../config/env.js'
import { toStoreTime } from '../lib/time.js'

const scryptAsync = promisify(scrypt)

export const PHONE_PATTERN = /^(\+62|62|0)8[0-9]{7,12}$/
export const normalizePhone = (phone) => phone.replace(/^(\+62|62|0)/, '62')

// Salah satu set parameter scrypt rekomendasi OWASP; memori ±16 MB per hash, muat di batas bawaan Node (32 MB).
const SCRYPT = { N: 16384, r: 8, p: 5 }
const PARAMS = `N=${SCRYPT.N},r=${SCRYPT.r},p=${SCRYPT.p}`
// Hash sebelum 08-12-2026 berformat scrypt$salt$hash dengan parameter bawaan Node.
const LEGACY = { N: 16384, r: 8, p: 1 }

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, 64, SCRYPT)
  return `scrypt$${PARAMS}$${salt.toString('hex')}$${hash.toString('hex')}`
}

function parseHash(stored) {
  const parts = stored.split('$')
  if (parts[0] !== 'scrypt') return null
  if (parts.length === 3) return { params: LEGACY, salt: parts[1], hash: parts[2] }
  if (parts.length !== 4) return null
  const params = Object.fromEntries(parts[1].split(',').map((kv) => kv.split('=')).map(([k, v]) => [k, Number(v)]))
  return { params, salt: parts[2], hash: parts[3] }
}

export async function verifyPassword(password, stored) {
  const parsed = parseHash(stored)
  if (!parsed?.salt || parsed.hash?.length !== 128) return false
  const actual = await scryptAsync(password, Buffer.from(parsed.salt, 'hex'), 64, parsed.params)
  return timingSafeEqual(actual, Buffer.from(parsed.hash, 'hex'))
}

// true kalau hash memakai parameter lama; diganti saat pemiliknya berhasil masuk.
export const needsRehash = (stored) => !stored.startsWith(`scrypt$${PARAMS}$`)

export function issueToken(user) {
  const token = jwt.sign({ sub: String(user.id), role: user.role }, env.JWT_SECRET, { expiresIn: '15m' })
  return { token, expires_at: toStoreTime(jwt.decode(token).exp * 1000) }
}

export const toApplication = (a) => ({
  id: a.id,
  status: a.status,
  shop_name: a.shop_name,
  shop_address: a.shop_address,
  note: a.note,
  submitted_at: toStoreTime(a.submitted_at),
  decided_at: toStoreTime(a.decided_at),
  rejection_message: a.rejection_message,
})

// Bentuk User di contract, dengan pengajuan warung terakhir.
export async function getUser(id, db = { query }) {
  const { rows } = await db.query(
    `select u.id, u.name, u.shop_name, u.email, u.email_verified_at, u.phone, u.role, u.price_tier, u.created_at, to_jsonb(a) as application
     from users u
     left join lateral (
       select * from wholesale_applications w where w.user_id = u.id order by w.submitted_at desc, w.id desc limit 1
     ) a on true
     where u.id = $1`,
    [id],
  )
  const u = rows[0]
  if (!u) return null
  return {
    id: u.id,
    name: u.name,
    shop_name: u.shop_name,
    email: u.email,
    email_verified: u.email_verified_at != null,
    phone: u.phone,
    role: u.role,
    price_tier: u.price_tier,
    wholesale_status: u.application?.status ?? 'none',
    wholesale_application: u.application && toApplication(u.application),
    created_at: toStoreTime(u.created_at),
  }
}
