import { Link } from 'react-router'
import { formatRupiah } from '../lib/format.js'
import { reveal } from '../lib/motion.js'

// Ringkasan BUYER di pages/Guide.jsx; kalau langkah di panduan berubah, ubah juga di sini.
export default function ShoppingSteps({ store }) {
  const steps = [
    ['Pilih barang', 'Cari di kolom pencarian atau buka Katalog, lalu tekan + di kartu barang.'],
    [
      'Checkout',
      store
        ? `Pilih Antar (maks. ${store.delivery_radius_km} km, gratis ongkir mulai ${formatRupiah(store.free_shipping_min)}) atau Ambil di toko.`
        : 'Pilih Antar atau Ambil di toko.',
    ],
    ['Bayar dengan QRIS', 'Bayar tepat sebesar total dalam 1 jam, lalu kirim foto bukti bayar.'],
    ['Pantau pesanan', 'Lihat statusnya di Akun → Pesanan saya.'],
  ]

  return (
    <section ref={reveal} id="cara-belanja" className="scroll-mt-36">
      <div className="mb-3 flex items-center justify-between lg:mb-4">
        <h2 className="text-heading">Cara belanja</h2>
        <Link to="/panduan" className="link">
          Panduan lengkap
        </Link>
      </div>
      <ol className="card grid gap-4 p-5 lg:grid-cols-4 lg:gap-6 lg:p-6">
        {steps.map(([title, desc], i) => (
          <li key={title} className="flex gap-3 lg:flex-col">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-tint font-bold text-navy" aria-hidden>
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-title font-bold">{title}</p>
              <p className="text-meta">{desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
