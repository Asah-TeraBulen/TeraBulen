import { useEffect, useState } from 'react'
import { api } from './api.js'

// Data lama tetap ada saat memuat ulang, supaya layar tidak kosong lalu lompat.
// "loading" diturunkan dari kunci permintaan, jadi effect tidak perlu mengubah state secara langsung.
export function useApi(path) {
  const [attempt, setAttempt] = useState(0)
  const key = `${path}#${attempt}`
  const [state, setState] = useState({ key: null })

  useEffect(() => {
    const ac = new AbortController()
    api(path, { signal: ac.signal }).then(
      (data) => setState({ key, data }),
      (error) => !ac.signal.aborted && setState({ key, error }),
    )
    return () => ac.abort()
  }, [path, key])

  const loading = state.key !== key
  return {
    data: state.data,
    error: loading ? undefined : state.error,
    loading,
    reload: () => setAttempt((n) => n + 1),
  }
}
