const rupiah = new Intl.NumberFormat('id-ID')

export const formatRupiah = (n) => `Rp ${rupiah.format(n)}`

// "62821188542120" → "0821-1885-4212"
export function formatPhone(wa) {
  const local = '0' + String(wa).replace(/^\+?62/, '')
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3')
}

export const formatTime = (hhmm) => hhmm.replace(':', '.')

export function hoursToday(openingHours, now = new Date()) {
  const today = openingHours?.find((d) => d.day === now.getDay())
  if (!today || today.closed) return null
  return `${formatTime(today.open)}–${formatTime(today.close)}`
}

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

// Kapan toko buka lagi, untuk kalimat "Pesanan diproses mulai …". Memakai jam perangkat (asumsi WIB).
export function nextOpening(openingHours, now = new Date()) {
  const nowHHMM = now.toTimeString().slice(0, 5)
  for (let i = 0; i < 8; i++) {
    const day = (now.getDay() + i) % 7
    const h = openingHours?.find((d) => d.day === day)
    if (!h || h.closed || (i === 0 && nowHHMM >= h.open)) continue
    const at = `pukul ${formatTime(h.open)}`
    return i === 0 ? at : i === 1 ? `besok ${at}` : `hari ${DAYS[day]} ${at}`
  }
  return null
}
