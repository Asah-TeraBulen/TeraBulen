# Pengembangan web dan API

[Web](web/) melayani pembeli dan pemilik dalam satu aplikasi React. [API](api/) menangani autentikasi, katalog, stok, pesanan, dan pembayaran. Web mengakses chatbot melalui API. Format permintaan dan respons mengikuti [kontrak OpenAPI](../docs/api/api-contract.json).

## Struktur kode

| Folder | Fungsi |
|---|---|
| [web/src/pages/](web/src/pages/) | Halaman pembeli dan dasbor pemilik |
| [web/src/components/](web/src/components/) | Komponen React, termasuk navigasi, kartu produk, dan panel pemilik |
| [web/src/lib/](web/src/lib/) | Klien API, keranjang, dan fungsi pemformatan |
| [api/src/routes/](api/src/routes/) dan [controllers/](api/src/controllers/) | Rute Express dan penanganan permintaan |
| [api/src/services/](api/src/services/) | Aturan bisnis dan integrasi layanan |
| [api/src/config/](api/src/config/), [middlewares/](api/src/middlewares/), [lib/](api/src/lib/) | Konfigurasi, pemeriksaan permintaan, dan fungsi pendukung |
| [api/scripts/](api/scripts/) dan [api/tests/](api/tests/) | Skrip administrasi dan pengujian API |

## Instalasi

Siapkan Node.js 22 versi terbaru dalam seri 22, npm, PostgreSQL 17, dan klien `psql`. Contoh berikut menggunakan Docker untuk PostgreSQL. Jika hanya ingin mencoba tampilan, cukup pasang dependensi web lalu ikuti bagian [API simulasi](#api-simulasi).

Jalankan setiap blok perintah dari **root repository**. API dan web memiliki dependensi masing-masing.

```bash
npm --prefix apps/api ci
npm --prefix apps/web ci
```

## Konfigurasi lokal

Untuk instalasi baru, buat satu server PostgreSQL lokal dengan dua database terpisah.

```bash
docker run -d --name tb-pg -e POSTGRES_PASSWORD=test -e POSTGRES_DB=terabulen -p 127.0.0.1:5433:5432 postgres:17
```

Tunggu sampai `docker exec tb-pg pg_isready -U postgres` menyatakan server siap. Jika sudah memakai PostgreSQL sendiri, sesuaikan alamat dan nama database berikut.

1. Salin [contoh konfigurasi API](../.env.example) menjadi `.env` di root jika file tersebut belum ada. Isi `JWT_SECRET` dengan nilai acak serta `OWNER_PHONE` dan `OWNER_PASSWORD` untuk membuat akun pemilik.
2. Gunakan `DATABASE_URL=postgres://postgres:test@localhost:5433/terabulen` untuk pengembangan dengan Docker di atas. Sisihkan database `postgres` pada server lokal ini khusus untuk tes.
3. Ikuti [panduan migrasi](../database/README.md#cara-menjalankan-migrasi) lalu [pengisian data awal](../database/README.md#cara-menjalankan-seed). Untuk perintah `psql`, ekspor `DATABASE_URL` di terminal dengan nilai pengembangan yang sama. Jika memakai Supabase yang sudah dimigrasikan manual, baca bagian **Baseline** terlebih dahulu.
4. Jika ingin mengaktifkan Tanya toko, jalankan [layanan AI](../services/ai/README.md) dan isi `AI_SERVICE_URL` serta `AI_INTERNAL_KEY` di konfigurasi API.

Web memakai Vite dan Tailwind CSS 4. Secara bawaan, Vite meneruskan permintaan `/api/v1` ke `http://localhost:3000`. Untuk mengubah tujuan, salin [contoh konfigurasi web](web/.env.example) ke `apps/web/.env`, isi `API_PROXY`, lalu mulai ulang Vite. Biarkan `VITE_API_URL` kosong saat memakai proxy.

### Catatan katalog dan foto

[Katalog sintetis](../data/synthetic/katalog_produk_terabulen.csv) memuat 24 produk, sedangkan [SQL data awal](../database/seeds/001_seed.sql) memuat 32 produk. Gunakan SQL untuk mengisi database. Saat membandingkan hasil dengan CSV, perhatikan bahwa beberapa kode seperti `MINUM030` hanya ada di SQL.

Produk `RKKECER01`, `JJN001`, dan `JJN003` disisipkan dalam keadaan nonaktif karena belum memiliki foto. Ikuti [panduan unggah foto](../database/README.md#cara-menjalankan-seed) untuk mengaktifkannya setelah foto tersedia.

## Menjalankan aplikasi

Jalankan API di terminal pertama.

```bash
npm --prefix apps/api run dev
```

Periksa `http://localhost:3000/api/v1/health`. Setelah API siap, jalankan web di terminal kedua dan buka `http://localhost:5173`.

```bash
npm --prefix apps/web run dev
```

## API simulasi

Prism menyajikan respons contoh dari kontrak OpenAPI tanpa database. Jalankan perintah berikut di dua terminal terpisah dengan sintaks Bash. Pastikan `VITE_API_URL` kosong.

```bash
# Terminal 1
npm --prefix apps/web run mock

# Terminal 2
API_PROXY=http://localhost:4010 npm --prefix apps/web run dev
```

Untuk kembali ke API lokal, hentikan kedua proses dan jalankan ulang web tanpa pengaturan sementara tersebut.

## Pengujian dan build

**Tes API menghapus dan membuat ulang skema `public`.** Gunakan database lokal khusus tes. Perintah berikut menetapkan alamat secara eksplisit karena konfigurasi Vitest membaca variabel dari terminal. Pada contoh Docker di atas, data pengembangan tersimpan terpisah di `terabulen`.

```bash
TEST_DATABASE_URL=postgres://postgres:test@localhost:5433/postgres npm --prefix apps/api test
```

Untuk web, jalankan tes, pemeriksaan ESLint, dan build produksi. Vite menyimpan hasil build di `apps/web/dist/`.

```bash
npm --prefix apps/web test
npm --prefix apps/web run lint
npm --prefix apps/web run build
```

## Deployment

- **API di Render.** [Konfigurasi Render](../render.yaml) memakai direktori `apps/api`, memasang dependensi produksi dengan `npm ci --omit=dev`, lalu menjalankan `npm start`. Isi variabel rahasia di dashboard Render dan arahkan `WEB_ORIGIN` ke domain web.
- **Web di Vercel.** Gunakan direktori `apps/web`. [Konfigurasi Vercel](web/vercel.json) meneruskan `/api/v1/*` ke Render dan menambahkan header `x-proxy-secret`. Samakan nilai `PROXY_SECRET` di kedua layanan. Jika domain API berubah, perbarui tujuan penerusan.
- **Pemeriksaan setelah deploy.** Buka `/api/v1/health` melalui domain web dan pastikan respons berisi `{"ok":true}`. Uji katalog dan login sebelum demo.
