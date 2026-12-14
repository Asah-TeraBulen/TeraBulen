import { createContext, useContext } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useToast } from '../components/toast.js'

export const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)

export const isOwner = (user) => user?.role === 'owner'

export const OWNER_SHOP_BLOCKED = 'Akun pemilik tidak bisa berbelanja. Ubah stok di Dashboard toko → Produk.'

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
