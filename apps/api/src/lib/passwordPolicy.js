import { readFileSync } from 'node:fs'

// NIST SP 800-63B: tolak kata sandi yang umum atau mudah ditebak dari data akun, tanpa aturan komposisi (huruf besar, simbol).
const COMMON = new Set(
  readFileSync(new URL('./common-passwords.txt', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line && !line.startsWith('#')),
)

const compact = (s) => s.toLowerCase().replace(/\s+/g, '')

// phone dalam format 62xxx. Mengembalikan pesan untuk pengguna, atau null kalau boleh dipakai.
export function passwordProblem(password, { phone, name }) {
  if (COMMON.has(password.toLowerCase())) return 'Kata sandi ini terlalu umum dan mudah ditebak. Pakai gabungan kata yang hanya Anda tahu.'
  const national = phone.replace(/^62/, '')
  if (password.includes(national) || password.includes(national.slice(-6))) return 'Kata sandi jangan berisi nomor HP Anda.'
  if (name && compact(password) === compact(name)) return 'Kata sandi jangan sama dengan nama Anda.'
  return null
}
