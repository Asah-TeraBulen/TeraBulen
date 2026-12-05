import { query, tx } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { clearFailures, lockedFor, recordFailure } from '../lib/loginLimiter.js'
import { endSession, rotateSession, startSession } from '../services/sessions.js'
import { getUser, hashPassword, issueToken, normalizePhone, PHONE_PATTERN, verifyPassword } from '../services/users.js'

const COOKIE = 'tb_refresh'
// Path hanya /auth agar cookie tidak ikut request lain. Secure hanya lewat HTTPS, supaya dev di http://localhost tetap jalan.
const cookieOptions = (req) => ({ httpOnly: true, secure: req.secure, sameSite: 'strict', path: '/api/v1/auth' })

function readCookie(req) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=')
    if (name === COOKIE) return value.join('=') || null
  }
  return null
}

async function sendSession(req, res, status, user) {
  const { token, expiresAt } = await startSession(user.id)
  res.cookie(COOKIE, token, { ...cookieOptions(req), expires: expiresAt })
  res.status(status).json({ ...issueToken(user), user })
}

// Hash pengganti agar login dengan nomor tak terdaftar butuh waktu yang sama (nomor tidak bisa ditebak dari waktu respons).
const DUMMY_HASH = await hashPassword('tidak-dipakai')

export async function register(req, res) {
  const { name, shop_name, shop_address, phone, password } = req.body
  const passwordHash = await hashPassword(password)
  const user = await tx(async (db) => {
    const { rows } = await db.query(
      `insert into users (name, shop_name, phone, password_hash) values ($1, $2, $3, $4)
       on conflict (phone) do nothing returning id`,
      [name, shop_name, normalizePhone(phone), passwordHash],
    )
    if (!rows[0]) throw new AppError(409, 'PHONE_TAKEN', 'Nomor HP ini sudah terdaftar. Silakan masuk.', 'phone')
    if (shop_name) {
      const app = await db.query(
        `insert into wholesale_applications (user_id, shop_name, shop_address) values ($1, $2, $3) returning id`,
        [rows[0].id, shop_name, shop_address],
      )
      await db.query(`insert into notifications (type, application_id) values ('wholesale_application', $1)`, [app.rows[0].id])
    }
    return getUser(rows[0].id, db)
  })
  await sendSession(req, res, 201, user)
}

export async function login(req, res) {
  const { phone, password } = req.body
  const normalized = PHONE_PATTERN.test(phone) ? normalizePhone(phone) : phone
  const key = `${req.ip}|${normalized}`
  const wait = lockedFor(key)
  if (wait) {
    res.set('Retry-After', String(wait))
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', `Terlalu banyak percobaan masuk. Coba lagi dalam ${Math.ceil(wait / 60)} menit.`)
  }
  const { rows } = await query('select id, password_hash from users where phone = $1', [normalized])
  const ok = await verifyPassword(password, rows[0]?.password_hash ?? DUMMY_HASH)
  if (!rows[0] || !ok) {
    recordFailure(key)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Nomor HP atau kata sandi salah.')
  }
  clearFailures(key)
  const user = await getUser(rows[0].id)
  await sendSession(req, res, 200, user)
}

export async function refresh(req, res) {
  const token = readCookie(req)
  const session = token && (await rotateSession(token))
  if (!session) {
    res.clearCookie(COOKIE, cookieOptions(req))
    throw new AppError(401, 'REFRESH_INVALID', 'Sesi berakhir. Silakan masuk lagi.')
  }
  res.cookie(COOKIE, session.token, { ...cookieOptions(req), expires: session.expiresAt })
  const user = await getUser(session.userId)
  res.json({ ...issueToken(user), user })
}

export async function logout(req, res) {
  const token = readCookie(req)
  if (token) await endSession(token)
  res.clearCookie(COOKIE, cookieOptions(req))
  res.sendStatus(204)
}

export async function getMe(req, res) {
  res.json(await getUser(req.user.id))
}

export async function updateMe(req, res) {
  const { name, shop_name } = req.body
  await query(
    `update users set name = coalesce($2, name), shop_name = case when $3 then $4 else shop_name end where id = $1`,
    [req.user.id, name ?? null, shop_name !== undefined, shop_name ?? null],
  )
  res.json(await getUser(req.user.id))
}
