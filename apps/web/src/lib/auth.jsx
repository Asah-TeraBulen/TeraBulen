import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api, onSession, refreshSession, setToken } from './api.js'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onSession(setUser)
    refreshSession().finally(() => setReady(true))
  }, [])

  const value = useMemo(() => {
    const start = (data) => {
      setToken(data.token)
      setUser(data.user)
      return data.user
    }
    return {
      user,
      updateUser: setUser,
      login: (phone, password) => api('/auth/login', { method: 'POST', body: { phone, password } }).then(start),
      register: (body) => api('/auth/register', { method: 'POST', body }).then(start),
      async logout() {
        await api('/auth/logout', { method: 'POST' }).catch(() => {})
        setToken(null)
        setUser(null)
      },
    }
  }, [user])

  // Halaman menunggu sesi pulih supaya permintaan pertama (mis. harga warung) sudah membawa token.
  if (!ready) return null
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)