import { Link, useOutletContext } from 'react-router'
import { MapPin } from 'lucide-react'
import { useApi } from '../lib/useApi.js'
import { formatPhone, hoursToday, nextOpening } from '../lib/format.js'
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard.jsx'
import EmptyState from '../components/EmptyState.jsx'

const STEPS = [
  'Pilih barang dan jumlahnya',
  'Pilih antar atau ambil di toko',
  'Bayar lewat QRIS, lalu unggah bukti bayar',
  'Toko mengecek pembayaran, lalu barang disiapkan',
]

// Belum ada: H-2a cek alamat, H-3 Pesan lagi (butuh login), tombol Tanya toko.
export default function Home() {
  const { store } = useOutletContext()
  const categories = useApi('/categories')
  const top = useApi('/analytics/top-products?limit=6')

  return (
    <div className="page space-y-8 py-6 lg:py-10">
      <Welcome store={store} />

      {categories.error && top.error ? (
        <EmptyState error title="Daftar barang belum bisa dimuat." hint="Periksa koneksi lalu coba lagi.">
          <button
            className="btn-secondary"
            onClick={() => {
              categories.reload()
              top.reload()
            }}
          >
            Coba lagi
          </button>
        </EmptyState>
      ) : (
        <>
          <Categories {...categories} />
          <TopProducts {...top} />
        </>
      )}

      <section aria-labelledby="cara-pesan">
        <h2 id="cara-pesan" className="mb-3 text-heading">
          Cara pesan
        </h2>
        <ol className="grid gap-2 lg:grid-cols-4 lg:gap-6">
          {STEPS.map((step, i) => (
            <li key={step} className="flex gap-3 lg:flex-col lg:gap-1">
              <span className="text-ink-10 tabular-nums">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function Welcome({ store }) {
  const hours = store && hoursToday(store.opening_hours)
  const reopen = store?.is_open_now === false && nextOpening(store.opening_hours)
  return (
    <section className="max-w-[60ch] space-y-2">
      <h1 className="text-heading lg:text-[28px] lg:leading-9">{store?.tagline || 'Grosir Tera Bulen'}</h1>
      <div className="flex gap-2 text-ink-11">
        <MapPin size={18} className="mt-0.5 shrink-0 text-ink-12" aria-hidden />
        <div>
          <p>Antar maks. 5 km dari toko atau ambil di toko.</p>
          {store && (
            <div className="lg:hidden">
              {hours && <p>Buka {hours}</p>}
              <a href={`https://wa.me/${store.whatsapp}`} className="block">
                WhatsApp {formatPhone(store.whatsapp)}
              </a>
            </div>
          )}
        </div>
      </div>
      {reopen && <p className="rounded-md bg-amber-3 px-3 py-2 text-amber-11">Toko sedang tutup. Pesanan diproses mulai {reopen}.</p>}
    </section>
  )
}

function Categories({ data, loading, error }) {
  if (error) return null
  return (
    <section aria-labelledby="kategori">
      <h2 id="kategori" className="mb-3 text-heading">
        Kategori
      </h2>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
        {loading && !data
          ? Array.from({ length: 5 }, (_, i) => <span key={i} className="chip w-28 bg-ink-3 shadow-none" aria-hidden />)
          : data.map((c) => (
              <Link key={c.id} to={`/katalog?kategori=${c.id}`} className="chip">
                {c.name}
              </Link>
            ))}
      </div>
    </section>
  )
}

// Bagian ini pelengkap: disembunyikan bila gagal atau datanya kurang dari 4.
function TopProducts({ data, loading, error }) {
  const items = data?.items ?? []
  if (error || (!loading && items.length < 4)) return null
  return (
    <section aria-labelledby="terlaris">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="terlaris" className="text-heading">
          Paling sering dibeli
        </h2>
        <Link to="/katalog?urut=terlaris" className="link lg:btn-secondary lg:text-ink-12 lg:no-underline">
          Lihat semua
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6 lg:gap-4">
        {loading && !data
          ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
          : items.slice(0, 6).map((p, i) => (
              <div key={p.id} className={i >= 4 ? 'hidden md:block' : undefined}>
                <ProductCard product={p} eager />
              </div>
            ))}
      </div>
    </section>
  )
}
