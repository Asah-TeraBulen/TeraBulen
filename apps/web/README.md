# apps/web

Website toko dan (nanti) dasbor pemilik Grosir Tera Bulen. React 19, Vite, React Router, Tailwind CSS v4.

Acuan tampilan: `docs/mockup/`. Acuan data: `docs/api/api-contract.json`.

## Menjalankan

```bash
npm install
npm run mock   # terminal 1: mock API dari contract (Prism, port 4010)
npm run dev    # terminal 2: http://localhost:5173, juga bisa dibuka dari HP lewat IP LAN
```

Mock Prism hanya mengembalikan contoh dari contract (satu produk berisi teks contoh), cukup untuk memastikan alur data. Untuk memakai API lokal:

```bash
API_PROXY=http://localhost:3000 npm run dev
```

## Perintah lain

- `npm test`: test logika di `src/lib/`.
- `npm run build`: hasil di `dist/`. Saat build produksi, isi `VITE_API_URL` kalau API tidak di domain yang sama.

## Struktur

- `src/lib/`: `api()` (format error contract), `useApi()`, format rupiah/jam/WhatsApp, pemetaan query Katalog.
- `src/components/`: layout (header, navigasi, footer), kartu produk, keadaan kosong/gagal.
- `src/pages/`: satu file per halaman.
