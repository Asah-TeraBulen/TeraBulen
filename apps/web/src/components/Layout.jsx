import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { House, LayoutGrid, LogIn, Search, ShoppingCart, X } from 'lucide-react'
import { useApi } from '../lib/useApi.js'
import { formatPhone, hoursToday } from '../lib/format.js'

export default function Layout() {
  const store = useApi('/store')
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1 pb-24 lg:pb-0">
        <Outlet context={{ store: store.data }} />
      </main>
      <Footer store={store.data} />
      <BottomNav />
    </div>
  )
}

function Header() {
  return (
    <header className="sticky top-0 z-20">
      <div className="bg-white">
        <div className="page flex flex-wrap items-center gap-x-3 gap-y-3 py-3 lg:flex-nowrap lg:gap-6">
          <Link to="/" className="mr-auto shrink-0 lg:mr-0">
            <img src="/logo.png" alt="Grosir Tera Bulen" width="640" height="244" className="h-10 w-auto lg:h-12" />
          </Link>
          <SearchBox />
          <Link to="/keranjang" className="btn relative px-3 lg:shadow-raised" aria-label="Keranjang">
            <ShoppingCart size={20} aria-hidden />
            <span className="hidden lg:inline">Keranjang</span>
          </Link>
          <Link to="/masuk" className="btn-secondary hidden lg:inline-flex">
            Masuk
          </Link>
        </div>
      </div>
      <nav aria-label="Navigasi utama" className="h-1 bg-brand-9 lg:h-10">
        <div className="page hidden h-full items-stretch gap-6 lg:flex">
          <TopLink to="/" end>Beranda</TopLink>
          <TopLink to="/katalog">Katalog</TopLink>
        </div>
      </nav>
    </header>
  )
}

function TopLink(props) {
  return (
    <NavLink
      {...props}
      className={({ isActive }) =>
        `flex items-center border-b-3 pt-[3px] text-white transition-colors ${isActive ? 'border-gold-3' : 'border-transparent hover:border-white/40'}`
      }
    />
  )
}

// Cari dari halaman mana pun membuka Katalog; di Katalog sendiri URL diganti tanpa menambah riwayat.
function SearchBox() {
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const onCatalog = pathname === '/katalog'
  const urlQ = onCatalog ? (params.get('q') ?? '') : ''
  const [text, setText] = useState(urlQ)
  const timer = useRef()

  useEffect(() => setText(urlQ), [urlQ])

  function go(value) {
    const next = new URLSearchParams(onCatalog ? params : undefined)
    if (value.trim()) next.set('q', value.trim())
    else next.delete('q')
    navigate(`/katalog?${next}`, { replace: onCatalog })
  }

  function onChange(e) {
    setText(e.target.value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => go(e.target.value), 300)
  }

  return (
    <form
      role="search"
      className="relative order-last w-full lg:order-none lg:mx-auto lg:max-w-md"
      onSubmit={(e) => {
        e.preventDefault()
        clearTimeout(timer.current)
        go(text)
      }}
    >
      <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-12" aria-hidden />
      <input
        type="search"
        value={text}
        onChange={onChange}
        placeholder="Cari barang, misal: minyak goreng"
        aria-label="Cari barang"
        className="h-11 w-full rounded-md bg-ink-3 pr-11 pl-10 text-base placeholder:text-ink-10 focus:outline-2 focus:outline-brand-9 lg:h-9 lg:text-body-d [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          aria-label="Hapus kata kunci"
          onClick={() => {
            setText('')
            clearTimeout(timer.current)
            go('')
          }}
          className="absolute top-0 right-0 flex size-11 items-center justify-center text-ink-11 lg:size-9"
        >
          <X size={18} aria-hidden />
        </button>
      )}
    </form>
  )
}

function Footer({ store }) {
  if (!store) return null
  const hours = hoursToday(store.opening_hours)
  return (
    <footer className="hidden bg-brand-10 text-gold-3 lg:block">
      <p className="page flex flex-wrap gap-x-6 gap-y-1 py-6">
        <span>{store.address}</span>
        {hours && <span>Buka {hours}</span>}
        <a href={`https://wa.me/${store.whatsapp}`} className="hover:text-white">
          WhatsApp {formatPhone(store.whatsapp)}
        </a>
      </p>
    </footer>
  )
}

function BottomNav() {
  const items = [
    { to: '/', label: 'Beranda', Icon: House, end: true },
    { to: '/katalog', label: 'Katalog', Icon: LayoutGrid },
    { to: '/masuk', label: 'Masuk', Icon: LogIn },
  ]
  return (
    <nav aria-label="Navigasi bawah" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-ink-6 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      {items.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `flex h-14 flex-col items-center justify-center gap-0.5 text-meta-d ${isActive ? 'text-brand-9' : 'text-ink-11'}`}
        >
          {({ isActive }) => (
            <>
              <Icon size={22} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
