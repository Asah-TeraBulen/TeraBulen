// Batas percobaan login gagal per (IP, nomor HP). Kunci gabungan supaya orang lain yang tahu nomor
// pemilik tidak bisa mengunci akun pemilik dari HP pemilik sendiri.
// shortcut: disimpan di memori satu proses, hilang saat restart; pindah ke Redis/DB kalau API dijalankan lebih dari satu instance.
export const MAX_FAILURES = 5
export const WINDOW_MS = 15 * 60 * 1000

const failures = new Map() // key -> { count, resetAt }

function entry(key, now) {
  const e = failures.get(key)
  if (e && e.resetAt <= now) {
    failures.delete(key)
    return null
  }
  return e ?? null
}

// Sisa detik terkunci, atau 0 kalau masih boleh mencoba.
export function lockedFor(key, now = Date.now()) {
  const e = entry(key, now)
  return e && e.count >= MAX_FAILURES ? Math.ceil((e.resetAt - now) / 1000) : 0
}

export function recordFailure(key, now = Date.now()) {
  const e = entry(key, now) ?? { count: 0, resetAt: now + WINDOW_MS }
  e.count += 1
  failures.set(key, e)
  if (failures.size > 10_000) for (const k of failures.keys()) entry(k, now) // buang yang sudah lewat
}

export const clearFailures = (key) => failures.delete(key)
export const resetLoginLimiter = () => failures.clear()
