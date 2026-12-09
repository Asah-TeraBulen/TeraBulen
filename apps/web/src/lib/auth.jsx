import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useToast } from '../components/ui.jsx'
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
      login: (identifier, password) => api('/auth/login', { method: 'POST', body: { identifier, password } }).then(start),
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

export const isOwner = (user) => user?.role === 'owner'

export const OWNER_SHOP_BLOCKED = 'Akun pemilik tidak bisa berbelanja. Ubah stok di Dasbor toko → Produk.'

// Aksi belanja: tamu diarahkan ke /masuk lalu kembali ke halaman ini; pemilik melihat toko seperti pembeli tapi ditolak.
export function useRequireBuyer() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  return (action) => {
    if (!user) return navigate('/masuk', { state: { from: location.pathname + location.search } })
    if (isOwner(user)) return toast?.(OWNER_SHOP_BLOCKED)
    action()
  }
}
