import { query, tx } from '../config/db.js'
import { AppError } from '../lib/errors.js'
import { clientIp, keysFor, LIMITS, refund, reserve } from '../lib/rateLimit.js'
import { endSession, rotateSession, startSession } from '../services/sessions.js'
import { passwordProblem } from '../lib/passwordPolicy.js'
import { notifyOwnerApplication } from '../services/notify.js'
import { confirmEmail, resendWait, sendVerification } from '../services/emailVerification.js'
import { getUser, hashPassword, issueToken, needsRehash, normalizePhone, PHONE_PATTERN, verifyPassword } from '../services/users.js'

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
  const { name, email, shop_name, shop_address, phone, password } = req.body
  // Sebelum hash scrypt dan email ke pemilik: daftar massal dari satu jaringan ditahan di sini.
  const wait = await reserve([{ key: `register:${clientIp(req)}`, limit: LIMITS.register }])
  if (wait) {
    res.set('Retry-After', String(wait))
    throw new AppError(429, 'TOO_MANY_REQUESTS', `Terlalu banyak pendaftaran dari jaringan ini. Coba lagi dalam ${Math.ceil(wait / 60)} menit.`)
  }
  const problem = passwordProblem(password, { phone: normalizePhone(phone), name })
  if (problem) throw new AppError(422, 'WEAK_PASSWORD', problem, 'password')
  const passwordHash = await hashPassword(password)
  const { user, applicationId } = await tx(async (db) => {
    const { rows } = await db.query(
      `insert into users (name, shop_name, phone, password_hash, email) values ($1, $2, $3, $4, $5)
       on conflict (phone) do nothing returning id`,
      [name, shop_name, normalizePhone(phone), passwordHash, email],
    )
    if (!rows[0]) throw new AppError(409, 'PHONE_TAKEN', 'Nomor HP ini sudah terdaftar. Silakan masuk.', 'phone')
    let applicationId = null
    if (shop_name) {
      const app = await db.query(
        `insert into wholesale_applications (user_id, shop_name, shop_address) values ($1, $2, $3) returning id`,
        [rows[0].id, shop_name, shop_address],
      )
      await db.query(`insert into notifications (type, application_id) values ('wholesale_application', $1)`, [app.rows[0].id])
      applicationId = app.rows[0].id
    }
    return { user: await getUser(rows[0].id, db), applicationId }
  })
  if (applicationId) await notifyOwnerApplication(applicationId)
  if (user.email) await sendVerification(user.id, user.email).catch((err) => console.error('Token konfirmasi gagal dibuat:', err.message))
  await sendSession(req, res, 201, user)
}

export async function login(req, res) {
  const { identifier, password } = req.body
  const byEmail = identifier.includes('@')
  const normalized = byEmail ? identifier.toLowerCase() : PHONE_PATTERN.test(identifier) ? normalizePhone(identifier) : identifier
  const keys = keysFor(clientIp(req), normalized)
  const wait = await reserve([{ key: keys.pair, limit: LIMITS.pair }, { key: keys.account, limit: LIMITS.account }])
  if (wait) {
    res.set('Retry-After', String(wait))
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', `Terlalu banyak percobaan masuk. Coba lagi dalam ${Math.ceil(wait / 60)} menit.`)
  }
  const { rows } = await query(
    byEmail
      ? 'select id, password_hash from users where email = $1 and email_verified_at is not null'
      : 'select id, password_hash from users where phone = $1',
    [normalized],
  )
  const ok = await verifyPassword(password, rows[0]?.password_hash ?? DUMMY_HASH)
  if (!rows[0] || !ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Nomor HP/email atau kata sandi salah.')
  }
  await refund(keys)
  if (needsRehash(rows[0].password_hash)) {
    // Gagal mengganti hash tidak boleh menggagalkan login; dicoba lagi di login berikutnya.
    await hashPassword(password)
      .then((hash) => query('update users set password_hash = $1 where id = $2', [hash, rows[0].id]))
      .catch((err) => console.error('rehash kata sandi gagal', err))
  }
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
  const { name, shop_name, email } = req.body
  const before = await getUser(req.user.id)
  const emailChanged = email !== undefined && email !== before?.email
  await query(
    `update users set name = coalesce($2, name), shop_name = case when $3 then $4 else shop_name end,
       email = case when $5 then $6 else email end,
       email_verified_at = case when $5 then null else email_verified_at end where id = $1`,
    [req.user.id, name ?? null, shop_name !== undefined, shop_name ?? null, emailChanged, email ?? null],
  )
  // Dalam jeda 60 dtk email tetap disimpan tapi tautan tidak dikirim (cegah spam ke alamat orang); pengguna bisa Kirim ulang.
  if (emailChanged && email && !(await resendWait(req.user.id))) await sendVerification(req.user.id, email)
  res.json(await getUser(req.user.id))
}

const VERIFY_ERRORS = {
  INVALID_TOKEN: [400, 'Tautan konfirmasi tidak berlaku. Minta tautan baru di Akun saya.'],
  EMAIL_TAKEN: [409, 'Email ini sudah dipakai akun lain.'],
}

export async function verifyEmail(req, res) {
  const result = await confirmEmail(req.body.token)
  if (result.error) {
    const [status, message] = VERIFY_ERRORS[result.error]
    throw new AppError(status, result.error, message)
  }
  res.json({ email_verified: true })
}

export async function resendVerification(req, res) {
  const user = await getUser(req.user.id)
  if (!user.email) throw new AppError(409, 'NO_EMAIL', 'Isi email dulu di Akun saya.')
  if (user.email_verified) throw new AppError(409, 'ALREADY_VERIFIED', 'Email sudah dikonfirmasi.')
  const wait = await resendWait(user.id)
  if (wait) {
    res.set('Retry-After', String(wait))
    throw new AppError(429, 'TOO_MANY_REQUESTS', 'Tunggu sebentar sebelum mengirim ulang.')
  }
  await sendVerification(user.id, user.email)
  res.sendStatus(204)
}
