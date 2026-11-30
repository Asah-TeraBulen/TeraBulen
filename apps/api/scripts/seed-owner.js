// Membuat atau memperbarui akun pemilik dari OWNER_PHONE dan OWNER_PASSWORD di .env.
import { pool } from '../src/config/db.js'
import { hashPassword, normalizePhone, PHONE_PATTERN } from '../src/services/users.js'

const phone = process.env.OWNER_PHONE?.trim() ?? ''
const password = process.env.OWNER_PASSWORD ?? ''
if (!PHONE_PATTERN.test(phone)) throw new Error('OWNER_PHONE belum diisi atau formatnya salah (contoh 6281234567890).')
if (password.length < 12) throw new Error('OWNER_PASSWORD minimal 12 karakter.')

try {
  const { rows } = await pool.query(
    `insert into users (name, phone, password_hash, role) values ('Pemilik', $1, $2, 'owner')
     on conflict (phone) do update set password_hash = excluded.password_hash, role = 'owner'
     returning id, phone, (xmax = 0) as created`,
    [normalizePhone(phone), await hashPassword(password)],
  )
  console.log(`Akun pemilik ${rows[0].created ? 'dibuat' : 'diperbarui'}: id ${rows[0].id}, HP ${rows[0].phone}`)
} finally {
  await pool.end()
}
