# Keamanan Backend Tera Bulen

Dokumen ini menjelaskan kontrol keamanan yang diterapkan pada `apps/api` dan skema PostgreSQL di `database/migrations/`.

## 1. Role Database Minimum & Row Level Security (RLS)

Sesuai [009_api_role.sql](../database/migrations/009_api_role.sql):

- **Migrasi** dijalankan menggunakan user pemilik/admin (`postgres`) agar bisa menjalankan DDL.
- **Runtime API (`DATABASE_URL`)** disarankan memakai role login terpisah yang mewarisi role `terabulen_api`:
  - `terabulen_api` dibuat dengan `NOLOGIN`, tanpa `SUPERUSER`, tanpa `BYPASSRLS`, dan tanpa hak DDL.
  - Hanya mendapat `SELECT, INSERT, UPDATE, DELETE` pada tabel dan `USAGE, SELECT` pada sequence di skema `public`.
- Cara membuat user login untuk `DATABASE_URL` di Supabase/PostgreSQL:
  ```sql
  create user terabulen_login with password 'kata-sandi-acak-kuat';
  grant terabulen_api to terabulen_login;
  ```
- **RLS aktif di seluruh tabel** dengan policy `api_all` khusus untuk `terabulen_api`. Hak bawaan Supabase untuk role `anon` dan `authenticated` dicabut agar Data API Supabase tidak bisa membaca atau menulis tabel secara langsung.
- Semua tabel baru dari migrasi berikutnya (mis. `schema_migrations`) wajib mengaktifkan RLS dan menambahkan policy `api_all`.

## 2. Rate Limit & Perlindungan IP Asli

Implementasi ada di [apps/api/src/lib/rateLimit.js](../apps/api/src/lib/rateLimit.js) dan tabel `login_attempts`:

- Hitungan disimpan di PostgreSQL (`reserve` sebelum operasi mahal seperti `scrypt` atau panggilan LLM) sehingga berlaku konsisten di semua instance server.
- Batas aktif (`LIMITS`):
  - `pair` (IP + nomor HP/email): **5 kali / 15 menit** — mencegah brute force tanpa membiarkan pihak lain mengunci akun pemilik dari luar IP pemilik.
  - `account` (per nomor HP/email dari IP mana pun): **30 kali / jam** — menahan serangan terdistribusi lintas IP.
  - `register` (per IP): **10 kali / jam**.
  - `chat` (per akun): **30 pesan / 10 menit**.
- Penentuan IP asli (`clientIp(req)`):
  - Request langsung lewat proxy Render memakai `TRUST_PROXY_HOPS` (3 hop di Render).
  - Request melalui rewrite Vercel diverifikasi menggunakan header `x-proxy-secret` (`timingSafeEqual` terhadap `PROXY_SECRET`) sebelum membaca `x-vercel-forwarded-for` / `x-real-ip` agar `X-Forwarded-For` tidak bisa dipalsukan klien.

## 3. Autentikasi, Cookie Sesi, & Kata Sandi

- **Access Token**: JWT (`HS256`, masa berlaku **15 menit**, klaim `sub`, `role`, `exp`). Disimpan hanya di memori JS frontend (`apps/web/src/lib/api.js`), bukan di `localStorage`. `role` dan `price_tier` tetap dibaca ulang dari database pada setiap request di `middlewares/auth.js`.
- **Refresh Token**: string acak 256-bit di cookie `tb_refresh` (`HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` saat HTTPS). Database (`refresh_tokens`) hanya menyimpan hash SHA-256-nya (`session_expires_at` 30 hari dari login).
- **Rotasi & Masa Tenggang**: setiap `/auth/refresh` mencabut token lama dan menerbitkan token baru di `family` yang sama. Pemakaian ulang token yang sudah dicabut lebih dari 15 detik (atau setelah family dicabut) membatalkan seluruh `family`. Token yang baru dicabut dalam 15 detik dengan `family` masih aktif diizinkan sekali untuk mencegah tab ganda saling mengeluarkan pengguna.
- **Kata sandi**: di-hash dengan `scrypt` (`N=16384, r=8, p=5`), diverifikasi dengan `timingSafeEqual`, dan memakai daftar kata sandi umum (`common-passwords.txt`) di `lib/passwordPolicy.js`.

## 4. Validasi Input & Storage

- Input JSON/query/params divalidasi dengan Zod (`lib/validate.js`), termasuk penolakan karakter NUL (`\u0000`) dan batas angka aman integer 32-bit agar tidak memicu error database 500.
- Bukti bayar disimpan di bucket privat (`proofs`) dan diakses lewat signed URL berumur 1 jam (`lib/storage.js`). Tipe file gambar dicek dari magic bytes (`imageType`), bukan dari nama berkas atau header `Content-Type`.
