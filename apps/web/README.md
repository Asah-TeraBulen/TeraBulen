# apps/web

Website toko dan (nanti) dasbor pemilik Grosir Tera Bulen. React 19, Vite, React Router, Tailwind CSS v4.

Acuan tampilan: `docs/mockup/`. Acuan data: `docs/api/api-contract.json`.

## Menjalankan

Web mengambil data dari API lokal (`apps/api`, port 3000), jadi jalankan API-nya dulu:

```bash
cd apps/api && npm run dev   # terminal 1: API di http://localhost:3000
cd apps/web && npm install
npm run dev                  # terminal 2: http://localhost:5173, juga bisa dibuka dari HP lewat IP LAN
```

Request `/api/v1` diteruskan oleh proxy Vite. Kalau API berjalan di alamat lain, isi `API_PROXY` di `apps/web/.env` (contoh di `.env.example`).

## Perintah lain

- `npm test`: test logika di `src/lib/`.
- `npm run mock`: mock API dari contract (Prism, port 4010), hanya berisi data contoh. Pakai dengan `API_PROXY=http://localhost:4010`.
- `npm run build`: hasil di `dist/`. Saat build produksi, isi `VITE_API_URL` kalau API tidak di domain yang sama.

## Struktur

- `src/lib/`: `api()` (format error contract), `useApi()`, format rupiah/jam/WhatsApp, pemetaan query Katalog.
- `src/components/`: layout (header, navigasi, footer), kartu produk, keadaan kosong/gagal.
- `src/pages/`: satu file per halaman.
