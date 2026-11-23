const BASE = import.meta.env.VITE_API_URL || '/api/v1'

export class ApiError extends Error {
  constructor(status, { code, message, field = null, details }) {
    super(message)
    Object.assign(this, { status, code, field, details })
  }
}

export async function api(path, { method = 'GET', body, token, signal } = {}) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body && JSON.stringify(body), signal })
  } catch (err) {
    if (signal?.aborted) throw err
    throw new ApiError(0, { code: 'NETWORK_ERROR', message: 'Tidak bisa terhubung. Periksa koneksi internet.' })
  }
  if (res.status === 204) return null

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? { code: 'SERVER_ERROR', message: 'Terjadi gangguan di server. Coba lagi.' })
  }
  return data
}
