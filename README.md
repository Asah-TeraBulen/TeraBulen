# Grosir Tera Bulen (Tim A26-CS075)

Platform pemesanan grosir & eceran online, dasbor manajemen pemilik toko, dan asisten chatbot AI untuk UMKM **Grosir Tera Bulen** (Cibiru, Bandung), dengan data katalog yang diadaptasi dari sistem kasir IPOS 4.0.

**URL publik:** `<ISI TIM>`

## Arsitektur Sistem

```text
Pembeli / Pemilik (Browser)
  │
  ▼  HTTPS (same-origin cookie & CSP)
apps/web (React 19 + Vite + Tailwind CSS v4 @ Vercel)
  │  rewrite /api/v1/* + header x-proxy-secret
  ▼
apps/api (Node.js 22 + Express 5 + Zod 4 @ Render)
  ├──► PostgreSQL + Supabase Storage (bucket privat proofs, bucket publik products)
  ├──► SMTP (notifikasi email opsional)
  └──► services/ai (FastAPI + TF-IDF/Hybrid Search + Gemini LLM milik tim AE)
```

## Prasyarat

- **Node.js** `>= 22` dan **npm**
- **Docker** (untuk menjalankan PostgreSQL 17 lokal saat development/testing) atau PostgreSQL lokal di port `5433`
- **Python 3.11+** (hanya jika menjalankan `services/ai` secara lokal)

## Menjalankan Secara Lokal

1. **Jalankan PostgreSQL lokal untuk development & test:**
   ```bash
   docker run -d --name tb-pg -e POSTGRES_PASSWORD=test -p 5433:5432 postgres:17
   ```
2. **Siapkan environment:**
   Salin `apps/api/.env.example` ke `.env` di root repo (dan `apps/web/.env.example` ke `apps/web/.env` bila perlu), lalu isi `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `OWNER_PHONE`, dan `OWNER_PASSWORD`.
3. **Pasang dependensi:**
   ```bash
   cd apps/api && npm install
   cd ../web && npm install
   ```
4. **Migrasi & seed database:**
   ```bash
   cd apps/api
   npm run migrate
   psql "$DATABASE_URL" -f ../../database/seeds/001_seed.sql
   npm run seed:owner
   npm run seed:images       # butuh SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY
   npm run seed:qris -- /path/ke/qris.png
   ```
   > Untuk database Supabase yang sudah menjalankan migrasi `001`–`012` sebelumnya secara manual, gunakan `npm run migrate -- --baseline 012 --yes`. Lihat [database/README.md](database/README.md).
5. **Jalankan API dan Web:**
   ```bash
   # Terminal 1
   cd apps/api && npm run dev

   # Terminal 2
   cd apps/web && npm run dev
   ```

## Variabel Environment (`apps/api`)

Lihat contoh lengkap dan komentar tiap variabel di [apps/api/.env.example](apps/api/.env.example).

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | Ya | Connection string PostgreSQL runtime API |
| `TEST_DATABASE_URL` | Saat test | Postgres lokal untuk Vitest (skema `public` di-reset saat test) |
| `JWT_SECRET` | Ya | Secret JWT minimal 16 karakter |
| `PORT` | Tidak | Port HTTP API (default `3000`) |
| `WEB_ORIGIN` | Tidak | Origin frontend untuk CORS & tautan email (default `http://localhost:5173`) |
| `TRUST_PROXY_HOPS` | Tidak | Jumlah hop proxy (lokal `1`, Render `3`) |
| `PROXY_SECRET` | Opsional | Rahasia shared header `x-proxy-secret` dengan Vercel |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Saat upload | Konfigurasi Supabase Storage |
| `STORAGE_BUCKET_PROOFS`, `STORAGE_BUCKET_PRODUCTS` | Tidak | Nama bucket Storage (default `proofs` & `products`) |
| `AI_SERVICE_URL`, `AI_INTERNAL_KEY`, `AI_TIMEOUT_MS` | Opsional | Alamat, kunci internal, dan timeout (default `30000` ms) layanan `services/ai` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `OWNER_NOTIFY_EMAIL` | Opsional | Konfigurasi email notifikasi |

## Pengujian

```bash
# Backend (butuh Postgres lokal di port 5433)
cd apps/api && npm test

# Frontend
cd apps/web && npm test && npm run lint && npm run build
```

## Catatan Data Katalog & Foto Produk

- **Produk tanpa foto:** `RKKECER01`, `JJN001`, dan `JJN003` belum memiliki berkas foto di `database/seeds/product-images/`, sehingga disisipkan dengan `is_active = false` agar tidak tampil tanpa foto di katalog pembeli. Ketika foto ditambahkan dan `npm run seed:images` dijalankan, produk tersebut otomatis diaktifkan kembali (kecuali jika memakai flag `--no-activate`).
- **Sinkronisasi CSV:** `data/synthetic/katalog_produk_terabulen.csv` saat ini berisi **24 baris produk** (25 baris termasuk header), sedangkan `database/seeds/001_seed.sql` berisi **32 produk** (8 kode termasuk `MINUM030` belum ada di file CSV). Tim Data Science perlu menyelaraskan CSV 32 baris di repo agar sumber seed konsisten.

## Deploy (Vercel & Render)

- **Backend (`apps/api`):** menggunakan konfigurasi [render.yaml](render.yaml) (runtime Node 22, region Singapore, `TRUST_PROXY_HOPS=3`).
- **Frontend (`apps/web`):** menggunakan [apps/web/vercel.json](apps/web/vercel.json) yang meneruskan `/api/v1/*` ke Render disertai header `x-proxy-secret`.
- **Keep-alive hari demo (Free Tier):** karena plan gratis Render tidur setelah 15 menit tanpa trafik, pasang layanan ping gratis (misalnya UptimeRobot atau cron-job.org) untuk memanggil `GET https://<domain-api>/api/v1/health` setiap **10 menit** selama hari demo agar server API tetap siap.

## Dokumentasi Terkait

- Kontrak API OpenAPI: [docs/api/api-contract.json](docs/api/api-contract.json)
- Koleksi Postman: [docs/api/postman-collection.json](docs/api/postman-collection.json)
- Kontrak Internal AI: [docs/api/internal-ai.md](docs/api/internal-ai.md)
- Panduan Pengguna: [docs/user-guide/README.md](docs/user-guide/README.md)
- Keamanan Backend: [docs/keamanan.md](docs/keamanan.md)
- Dokumentasi Database: [database/README.md](database/README.md)
- Laporan Pengujian & Audit: [docs/testing/testing-feedback-report.md](docs/testing/testing-feedback-report.md)

## Tim Pengembang (A26-CS075)

Kontributor repositori: `aabdlkarm`, `amay29`, `auliasdr24`, `faizabdullah12`, `lockatmee`.
