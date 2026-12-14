import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../lib/auth.js'
import { useApi } from '../lib/useApi.js'
import { formatPhone, formatRupiah } from '../lib/format.js'
import { reveal } from '../lib/motion.js'

// Panduan di dalam website, ringkasan dari docs/user-guide/README.md. Ubah keduanya bersamaan.
const BUYER = [
  {
    title: 'Pilih barang',
    steps: [
      <>
        Cari nama barang di kolom <b>Cari barang</b>, atau buka{' '}
        <Link className="link" to="/katalog">
          Katalog
        </Link>
        .
      </>,
      <>
        Tekan <b>+</b> di kartu barang, atau buka barangnya lalu tekan <b>Tambah ke keranjang</b>.
      </>,
      <>
        Label stok: <b>Tersedia</b>, <b>Sisa [jumlah]</b> kalau tinggal sedikit, atau <b>Habis</b>.
      </>,
    ],
  },
  {
    title: 'Keranjang dan checkout',
    steps: [
      <>
        Buka <b>Keranjang</b>, ubah jumlah dengan tombol − dan +.
      </>,
      ({ freeMin, radius }) => (
        <>
          Pilih <b>Antar</b> (alamat maks. {radius} km dari toko, gratis ongkir mulai {freeMin}) atau <b>Ambil di toko</b>.
        </>
      ),
      <>
        Tekan <b>Lanjut ke checkout</b>. Belum masuk? Kamu diarahkan ke <b>Masuk</b>; pilih <b>Daftar</b> kalau belum punya akun.
      </>,
      <>
        Isi nama penerima dan alamat, lalu tekan <b>Buat pesanan</b>.
      </>,
    ],
  },
  {
    title: 'Bayar dengan QRIS (maks. 1 jam)',
    steps: [
      <>Pindai QRIS dengan aplikasi bank atau dompet digital.</>,
      <>
        Bayar <b>tepat</b> sebesar <b>Total yang harus dibayar</b>.
      </>,
      <>
        Simpan tangkapan layar bukti bayar, tekan <b>Pilih foto bukti bayar</b>, lalu <b>Kirim bukti bayar</b>.
      </>,
      <>
        Lewat 1 jam tanpa bukti bayar, pesanan jadi <b>Kedaluwarsa</b> dan perlu dibuat ulang.
      </>,
    ],
  },
  {
    title: 'Pantau pesanan',
    steps: [
      <>
        Buka <b>Akun</b> → <b>Pesanan saya</b>.
      </>,
      <>
        Urutan status: Pesanan dibuat → Bukti bayar diunggah → Pembayaran diverifikasi → Pesanan disiapkan → Sedang diantar / Siap diambil →
        Selesai.
      </>,
      <>
        Kalau bukti bayar ditolak, pesanan dibatalkan dan alasannya tampil di halaman status. Masukkan barang ke keranjang lagi untuk
        memesan ulang. Kalau sudah transfer, hubungi toko lewat WhatsApp.
      </>,
    ],
  },
  {
    title: 'Harga warung',
    steps: [
      <>
        Punya warung? Buka <b>Akun</b> → <b>Ajukan akun warung</b>, isi nama warung, lalu <b>Kirim pengajuan</b>.
      </>,
      <>Setelah disetujui toko, harga warung berlaku di semua halaman.</>,
    ],
  },
  {
    title: 'Ada pertanyaan?',
    steps: [
      <>
        Tekan <b>Tanya toko</b> di pojok kanan bawah untuk tanya harga, stok, jam buka, atau ongkir.
      </>,
    ],
  },
]

const OWNER = [
  {
    title: 'Periksa pembayaran',
    steps: [
      <>
        Buka <b>Pesanan</b>, pilih pesanan berstatus <b>Perlu diverifikasi</b>.
      </>,
      <>
        Cocokkan foto bukti bayar dengan <b>Total</b> dan uang yang masuk ke rekening QRIS.
      </>,
      <>
        Sesuai: tekan <b>Terima Rp [total]</b> (tombolnya menyebut nominal pesanan). Stok sudah ditahan sejak pesanan dibuat.
      </>,
      <>
        Tidak sesuai: tekan <b>Tolak</b>, pilih alasan, lalu <b>Tolak pembayaran</b>. Pesanan dibatalkan dan stoknya kembali.
      </>,
    ],
  },
  {
    title: 'Proses pesanan',
    steps: [
      <>
        Antar: <b>Tandai sedang diantar</b> → <b>Tandai selesai</b>.
      </>,
      <>
        Ambil di toko: <b>Tandai siap diambil</b> → <b>Tandai selesai</b>.
      </>,
    ],
  },
  {
    title: 'Kelola produk',
    steps: [
      <>
        Buka <b>Produk</b>. Cari nama atau kode, atau nyalakan <b>Stok menipis saja</b>.
      </>,
      <>
        Tekan <b>Tambah produk</b> atau pilih produk lalu <b>Ubah produk</b>, kemudian <b>Simpan perubahan</b>.
      </>,
    ],
  },
  {
    title: 'Setujui akun warung',
    steps: [
      <>
        Buka <b>Akun warung</b>, periksa pengajuan berstatus <b>Menunggu</b>, lalu tekan <b>Setujui</b> atau <b>Tolak</b>.
      </>,
    ],
  },
]

export default function Guide() {
  const { user } = useAuth()
  const { hash } = useLocation()
  const store = useApi('/store').data
  const vars = {
    freeMin: store ? formatRupiah(store.free_shipping_min) : 'batas gratis ongkir',
    radius: store?.delivery_radius_km ?? 5,
  }

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-6 sm:px-5 lg:gap-5 lg:py-10">
      <h1 className="text-heading">Cara belanja</h1>

      {BUYER.map((s, i) => (
        <Section key={s.title} n={i + 1} {...s} vars={vars} />
      ))}

      {user?.role === 'owner' && (
        <>
          <h2 id="pemilik" className="mt-4 scroll-mt-24 text-heading">
            Untuk pemilik toko
          </h2>
          {OWNER.map((s, i) => (
            <Section key={s.title} n={i + 1} {...s} vars={vars} />
          ))}
        </>
      )}

      <section ref={reveal} className="card p-5 lg:p-6">
        <h2 className="text-title font-bold">Kalau ada masalah</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
          <li>
            Alamat lebih dari {vars.radius} km: pilih <b>Ambil di toko</b>.
          </li>
          <li>
            Pesanan <b>Kedaluwarsa</b>: buat pesanan baru dari keranjang.
          </li>
          <li>
            Lupa kata sandi atau nomor HP berganti: hubungi toko
            {store?.whatsapp && (
              <>
                {' '}
                lewat{' '}
                <a className="link" href={`https://wa.me/${store.whatsapp}`}>
                  WhatsApp {formatPhone(store.whatsapp)}
                </a>
              </>
            )}
            .
          </li>
        </ul>
      </section>
    </div>
  )
}

function Section({ n, title, steps, vars }) {
  return (
    <section ref={reveal} className="card p-5 lg:p-6">
      <h2 className="text-title font-bold">
        {n}. {title}
      </h2>
      <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5">
        {steps.map((step, i) => (
          <li key={i}>{typeof step === 'function' ? step(vars) : step}</li>
        ))}
      </ol>
    </section>
  )
}
