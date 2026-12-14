# Database Grosir Tera Bulen

Skema PostgreSQL (Supabase) untuk platform pemesanan dan dasbor pemilik Grosir Tera Bulen.

## Daftar Migrasi

File migrasi berada di `database/migrations/` dan harus dijalankan berurutan:

| Berkas | Keterangan |
|---|---|
| `001_init.sql` | Tabel inti (`store`, `users`, `wholesale_applications`, `categories`, `products`, `orders`, `order_items`, `payment_proofs`, `order_events`, `notifications`, `chat_messages`) + enable RLS. |
| `002_views.sql` | View `v_top_products` (`security_invoker = true`) untuk menggabungkan penjualan historis IPOS dan pesanan web. |
| `003_refresh_tokens.sql` | Tabel `refresh_tokens` untuk rotasi sesi + deteksi pencurian token. |
| `004_*`, `005_*` | **Catatan:** Nomor `004` dan `005` tidak ada di repo (konfirmasi ke tim jika pernah dibuat terpisah). |
| `006_user_email.sql` | Menambahkan kolom opsional `users.email`. |
| `007_email_verification.sql` | Kolom `users.email_verified_at` dan tabel `email_verifications`. |
| `008_login_attempts.sql` | Tabel `login_attempts` untuk rate limiting bersama lintas instance. |
| `009_api_role.sql` | Membuat role `terabulen_api` (`NOLOGIN`) dengan policy `api_all` dan mencabut akses `anon`/`authenticated`. |
| `010_store_hero.sql` | Menambahkan kolom `store.hero_image_url`. |
| `011_order_cancelled.sql` | Menambahkan status `cancelled` pada constraint `orders.status`. |
| `012_reserve_stock_on_checkout.sql` | **TIDAK idempotent.** Memotong stok sekali untuk pesanan terbuka sebelum fitur tahan stok di checkout. Jangan dijalankan dua kali! |
| `013_notifications_on_proof.sql` | Menandai notifikasi lama dari pesanan `awaiting_payment` sebagai sudah dibaca. |
| `014_performance_indexes.sql` | Menambahkan indeks untuk `orders` (`awaiting_payment`), `order_items (product_id)`, dan `notifications (order_id)`. |

## Cara Menjalankan Migrasi

Gunakan skrip `migrate` di `apps/api`:

```bash
# Database lokal baru (membaca DATABASE_URL dari ../../.env)
cd apps/api
npm run migrate
```

### Database Supabase yang Sudah Berjalan (Baseline)

Jika database Supabase sudah pernah menerima migrasi `001` sampai `012` secara manual sebelumnya, **jangan** jalankan ulang dari awal (terutama `012` yang memotong stok). Tandai `001`–`012` sebagai sudah diterapkan lalu jalankan `013+`:

```bash
cd apps/api
npm run migrate -- --baseline 012 --yes
```

> Flag `--yes` wajib disertakan bila host `DATABASE_URL` bukan `localhost`/`127.0.0.1`.

## Cara Menjalankan Seed

Mulai setiap blok perintah dari root repo. Untuk `psql`, pastikan variabel koneksi yang digunakan sudah tersedia di terminal karena `psql` tidak membaca `.env` secara otomatis. Untuk mengunggah foto atau QRIS, isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` sesuai [contoh konfigurasi](../.env.example).

1. **Data toko, kategori, dan katalog awal** (aman dijalankan ulang; produk memakai `on conflict (code) do nothing` agar tidak menimpa stok/harga produksi):
   ```bash
   psql "$DATABASE_URL" -f database/seeds/001_seed.sql
   ```
2. **Akun pemilik toko** (dari `OWNER_PHONE` & `OWNER_PASSWORD` di `.env`):
   ```bash
   cd apps/api && npm run seed:owner
   ```
3. **Foto produk & hero** (`database/seeds/product-images/` & `store-images/`):
   ```bash
   cd apps/api && npm run seed:images
   ```
   Gunakan `--no-activate` bila tidak ingin otomatis mengaktifkan produk nonaktif yang baru mendapat gambar.
4. **Gambar QRIS toko**:
   ```bash
   cd apps/api && npm run seed:qris -- /path/ke/qris.png
   ```
5. **Akun warung contoh (khusus demo)** & **reset stok demo (khusus lokal/demo)**:
   ```bash
   cd apps/api && npm run seed:demo-warung
   cd ../..
   # HANYA untuk database lokal/demo (MENIMPA STOK):
   psql "$TEST_DATABASE_URL" -f database/seeds/reset-demo-stock.sql
   ```
