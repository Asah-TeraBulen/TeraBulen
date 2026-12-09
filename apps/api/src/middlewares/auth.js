import jwt from 'jsonwebtoken'
import { query } from '../config/db.js'
import { env } from '../config/env.js'
import { AppError } from '../lib/errors.js'

// role dan price_tier dibaca dari database karena bisa berubah setelah token dibuat (akun warung disetujui).
async function userFromToken(req) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) return null
  let claims
  try {
    claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] })
  } catch {
    return null
  }
  if (!/^\d+$/.test(claims.sub ?? '')) return null
  const { rows } = await query('select id, role, price_tier from users where id = $1', [claims.sub])
  return rows[0] ?? null
}

// Token tidak ada, tidak sah, atau kedaluwarsa = tamu.
export async function optionalAuth(req, res, next) {
  req.user = await userFromToken(req)
  next()
}

export async function requireAuth(req, res, next) {
  req.user = await userFromToken(req)
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Sesi berakhir. Silakan masuk lagi.')
  next()
}

// Dipasang setelah requireAuth. role dibaca dari database, bukan dari klaim token.
export function requireOwner(req, res, next) {
  if (req.user.role !== 'owner') throw new AppError(403, 'FORBIDDEN', 'Halaman ini hanya untuk pemilik toko.')
  next()
}

// Dipasang setelah requireAuth. Pemilik hanya melihat toko; stok diubah dari dasbor.
export function rejectOwner(req, res, next) {
  if (req.user.role === 'owner') throw new AppError(403, 'FORBIDDEN', 'Akun pemilik tidak bisa membuat pesanan.')
  next()
}
