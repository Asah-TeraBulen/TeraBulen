const BASE = import.meta.env.VITE_API_URL || '/api/v1'

export class ApiError extends Error {
  constructor(status, { code, message, field = null, details }) {
    super(message)
    Object.assign(this, { status, code, field, details })
  }
}

// Access token hanya di memori, supaya skrip asing (XSS) tidak bisa mengambilnya dari localStorage.
// Refresh token ada di cookie HttpOnly tb_refresh yang diurus browser.
let accessToken = null
let onSessionChange = () => {}
export const setToken = (token) => { accessToken = token }
export const onSession = (fn) => { onSessionChange = fn }

async function send(path, { method = 'GET', body, signal } = {}) {
  const headers = {}
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  try {
    return await fetch(BASE + path, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      signal,
      credentials: 'include',
    })
  } catch (err) {
    if (signal?.aborted) throw err
    throw new ApiError(0, { code: 'NETWORK_ERROR', message: 'Tidak bisa terhubung. Periksa koneksi internet.' })
  }
}

// Satu refresh bersama: refresh token diputar setiap dipakai, jadi dua refresh bersamaan akan saling membatalkan sesi.
let refreshing = null
export function refreshSession() {
  refreshing ??= send('/auth/refresh', { method: 'POST' })
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
    .then((data) => {
      setToken(data?.token ?? null)
      onSessionChange(data?.user ?? null)
      return data
    })
    .finally(() => { refreshing = null })
  return refreshing
}

export async function api(path, options) {
  let res = await send(path, options)
  // Access token berumur 15 menit: saat ditolak, perbarui sekali lalu ulangi.
  if (res.status === 401 && accessToken && !path.startsWith('/auth/') && (await refreshSession())) {
    res = await send(path, options)
  }
  if (res.status === 204) return null

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? { code: 'SERVER_ERROR', message: 'Terjadi gangguan di server. Coba lagi.' })
  }
  return data
}
