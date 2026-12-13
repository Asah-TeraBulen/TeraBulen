import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Clock, LayoutGrid, MapPin, Package, Truck } from 'lucide-react'
import { useApi } from '../lib/useApi.js'
import { formatRupiah, nextOpening } from '../lib/format.js'
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import WholesaleHint from '../components/WholesaleHint.jsx'
import ShoppingSteps from '../components/ShoppingSteps.jsx'
import { reveal } from '../lib/motion.js'

// Hero beranimasi sekali per muat halaman; kembali ke Beranda lewat navigasi tidak memutarnya lagi.
let heroPlayed = false

export default function Home() {
  const { store, user } = useOutletContext()
  const categories = useApi('/categories')
  const top = useApi('/analytics/top-products?limit=4')
  const topItems = top.data?.items ?? []

  return (
    <div className="page space-y-6 py-4 lg:space-y-10 lg:py-8">
      <Hero imageUrl={store?.hero_image_url} />

      {store && !store.is_open_now && (
        <p className="flex items-center gap-2 rounded-field border border-line bg-white px-4 py-3 text-meta">
          <Clock size={18} className="shrink-0" aria-hidden />
          Toko sedang tutup. Pesanan diproses mulai {nextOpening(store.opening_hours) ?? 'jam buka berikutnya'}.
        </p>
      )}

      {store && (
        <section ref={reveal} className="grid grid-cols-2 gap-3 lg:gap-6">
          <InfoStrip icon={MapPin}>Antar sampai {store.delivery_radius_km} km dari toko</InfoStrip>
          <InfoStrip icon={Truck}>Gratis ongkir mulai {formatRupiah(store.free_shipping_min)}</InfoStrip>
        </section>
      )}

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
          {!categories.error && <Categories data={categories.data} />}

          <WholesaleHint user={user} />

          {/* Terlaris bukan bagian inti: < 4 produk atau gagal muat → disembunyikan. */}
          {(top.loading && !top.data) || topItems.length >= 4 ? (
            <section ref={reveal}>
              <div className="mb-3 flex items-center justify-between lg:mb-4">
                <h2 className="text-heading">Terlaris</h2>
                <Link to="/katalog?urut=terlaris" className="link">
                  Lihat semua
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6">
                {top.data
                  ? topItems.slice(0, 4).map((p) => (
                      <div key={p.id} className="transition-opacity duration-200 ease-out starting:opacity-0">
                        <ProductCard product={p} badge="Terlaris" />
                      </div>
                    ))
                  : Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
              </div>
            </section>
          ) : null}
        </>
      )}

      <ShoppingSteps store={store} />

      {store && (
        <section ref={reveal} className="relative overflow-hidden rounded-card border border-line bg-cream px-5 py-5 lg:px-8 lg:py-6">
          <span className="absolute -top-10 -right-10 size-28 rounded-full bg-pink lg:size-36" aria-hidden />
          <div className="relative max-w-[80%]">
            <h2 className="text-title lg:text-heading">Belanja lebih banyak, ongkir gratis</h2>
            <p className="mt-1 text-meta lg:text-body">
              Gratis ongkir untuk belanja mulai {formatRupiah(store.free_shipping_min)} dalam jarak {store.delivery_radius_km} km.
            </p>
          </div>
        </section>
      )}
    </div>
  )
}

function Hero({ imageUrl }) {
  const [play] = useState(() => !heroPlayed)
  useEffect(() => {
    heroPlayed = true
  }, [])
  const enter = play ? 'hero-in' : ''

  return (
    <section className="relative overflow-hidden rounded-hero bg-pink-soft p-5 md:flex md:flex-row-reverse md:items-center md:gap-6 md:px-8 md:py-8 lg:gap-8 lg:rounded-hero-lg lg:px-12 lg:py-10">
      <span className="absolute -top-6 -right-6 size-28 rounded-full bg-pink lg:size-40" aria-hidden />
      <span className="absolute top-10 -left-8 size-28 rounded-full bg-pink md:top-auto md:bottom-10 md:left-auto md:right-[36%] md:size-20" aria-hidden />
      {imageUrl && (
        <img
          src={imageUrl}
          alt=""
          width="152"
          height="104"
          className="relative mx-auto mb-6 h-auto w-full max-w-[320px] motion-safe:animate-[float_6s_ease-in-out_infinite] md:mb-0 md:w-[44%] md:max-w-[440px]"
        />
      )}
      <div className="relative md:flex-1">
        <h1 className="text-[28px] leading-[34px] tracking-tight lg:text-[44px] lg:leading-[52px]">Kebutuhan harian, tinggal klik.</h1>
        <p className={`mt-3 text-meta lg:text-body lg:max-w-md ${enter}`}>
          Sembako, camilan, minuman, dan kebutuhan rumah diantar sampai depan pintu.
        </p>
        <div className={`mt-5 flex flex-wrap gap-3 ${enter}`} style={{ '--delay': '60ms' }}>
          <Link to="/katalog" className="btn-primary">
            Belanja sekarang
          </Link>
          <a href="#kategori" className="btn-secondary border-white">
            Lihat kategori
          </a>
        </div>
        <a href="#cara-belanja" className={`link mt-4 inline-block ${enter}`} style={{ '--delay': '120ms' }}>
          Baru pertama belanja? Lihat caranya
        </a>
      </div>
    </section>
  )
}

function InfoStrip({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-3 rounded-field border border-line bg-white p-3 lg:px-5 lg:py-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pink-soft">
        <Icon size={18} aria-hidden />
      </span>
      <p className="text-meta-d leading-4 font-bold lg:text-body-d">{children}</p>
    </div>
  )
}

function Categories({ data }) {
  // 6 kategori dengan barang terbanyak; sisanya ada di Katalog.
  const list = data && [...data].sort((a, b) => b.product_count - a.product_count).slice(0, 6)
  return (
    <section ref={reveal} id="kategori" className="scroll-mt-36">
      <h2 className="mb-3 text-heading lg:mb-4">Kategori</h2>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6 lg:gap-4">
        {list
          ? list.map((c, i) => {
              const Icon = i % 2 ? LayoutGrid : Package
              return (
                <Link
                  key={c.id}
                  to={`/katalog?kategori=${c.id}`}
                  className={`flex min-h-[120px] flex-col justify-between gap-3 rounded-card p-3 transition-[filter,scale,opacity] duration-150 ease-out hover:brightness-[.97] active:scale-[.97] starting:opacity-0 ${i % 2 ? 'bg-cream' : 'bg-pink-soft'}`}
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-white">
                    <Icon size={18} aria-hidden />
                  </span>
                  <span className="text-meta-d leading-4 font-bold break-words lg:text-body-d">{c.name}</span>
                </Link>
              )
            })
          : Array.from({ length: 6 }, (_, i) => <div key={i} className="min-h-[120px] rounded-card bg-pink-soft" aria-hidden />)}
      </div>
    </section>
  )
}
