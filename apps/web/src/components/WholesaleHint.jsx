import { useState } from 'react'
import { Link } from 'react-router'
import { X } from 'lucide-react'

const CLOSED_KEY = 'tb_wholesale_hint_closed'

// C-13: hanya untuk tamu dan akun eceran yang belum pernah mengajukan; sekali ditutup tidak muncul lagi.
export default function WholesaleHint({ user, className = '' }) {
  const [closed, setClosed] = useState(() => localStorage.getItem(CLOSED_KEY) === '1')
  if (closed || (user && user.wholesale_status !== 'none')) return null

  return (
    <p className={`flex items-center gap-2 rounded-field bg-rose-tint py-1 pr-1 pl-4 text-navy lg:text-body-d ${className}`}>
      <span className="flex-1 py-2">
        Punya warung? Daftar sebagai akun warung untuk harga grosir.{' '}
        <Link to={user ? '/akun' : '/daftar'} className="link font-bold">
          Ajukan
        </Link>
      </span>
      <button
        type="button"
        aria-label="Tutup info akun warung"
        onClick={() => {
          localStorage.setItem(CLOSED_KEY, '1')
          setClosed(true)
        }}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-meta hover:text-navy"
      >
        <X size={18} aria-hidden />
      </button>
    </p>
  )
}
