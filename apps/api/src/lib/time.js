// Contract: waktu ISO 8601 dengan offset zona toko. WIB tetap +07:00 tanpa DST.
export function toStoreTime(value) {
  if (value == null) return null
  const ms = new Date(value).getTime() + 7 * 3600_000
  return new Date(ms).toISOString().slice(0, 19) + '+07:00'
}
