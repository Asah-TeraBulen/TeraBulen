import { useEffect, useState } from 'react'
import { api } from './api.js'

// Data lama tetap ada saat memuat ulang, supaya layar tidak kosong lalu lompat.
export function useApi(path) {
  const [state, setState] = useState({ loading: true })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const ac = new AbortController()
    setState((s) => ({ data: s.data, loading: true }))
    api(path, { signal: ac.signal }).then(
      (data) => setState({ data, loading: false }),
      (error) => !ac.signal.aborted && setState({ error, loading: false }),
    )
    return () => ac.abort()
  }, [path, attempt])

  return { ...state, reload: () => setAttempt((n) => n + 1) }
}
