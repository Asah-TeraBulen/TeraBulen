# Keamanan

Website ini adalah simulasi produk akhir. Fiturnya mengikuti MVP, tetapi keamanannya mengikuti standar produk jadi: OWASP ASVS L2, NIST SP 800-63B untuk kata sandi, dan UU 27/2022 tentang Pelindungan Data Pribadi. Kebutuhannya tercatat di PRD sebagai NF-SEC-01 sampai NF-SEC-05.

## Penyimpanan kata sandi

Kata sandi asli tidak pernah disimpan. Saat pengguna mendaftar atau masuk, kata sandi dikirim ke `apps/api` lewat HTTPS. Di sana kata sandi diubah menjadi hash scrypt dengan salt acak 16 byte, lalu hanya hash itu yang disimpan di kolom `users.password_hash`. Dari hash tidak bisa didapat kembali kata sandi aslinya. Saat login, kata sandi yang diketik di-hash lagi dengan salt yang sama lalu dibandingkan dengan perbandingan waktu-konstan.

- **Format hash:** `scrypt$N=16384,r=8,p=5$<salt>$<hash>`. Parameternya mengikuti salah satu set rekomendasi OWASP (memori ±16 MB, sekitar 0,4 detik per hash). Hash format lama `scrypt$<salt>$<hash>` (sebelum 08-12-2026) tetap diterima, dan otomatis diganti ke format baru saat pemiliknya berhasil masuk.
- **Kebijakan kata sandi (NIST SP 800-63B):** minimal 8 karakter, tanpa aturan wajib huruf besar atau simbol. Saat daftar, kata sandi ditolak (`WEAK_PASSWORD`) kalau termasuk daftar kata sandi umum, berisi nomor HP (atau 6 digit terakhirnya), atau sama dengan nama. Daftarnya ada di `apps/api/src/lib/common-passwords.txt`, berisi ±12 ribu kata sandi: daftar zxcvbn (Dropbox, lisensi MIT) ditambah kata umum Indonesia dengan variasi angka.
- **Akun pemilik dan akun contoh** dibuat lewat skrip seed. Kebijakan ini tidak berlaku untuk keduanya, tetapi `seed:owner` mewajibkan minimal 12 karakter.

## Konfirmasi email

Email baru dipakai untuk masuk dan menerima notifikasi setelah dikonfirmasi. Tautan konfirmasi berisi token acak 256-bit (`randomBytes(32)`). Yang disimpan di database hanya hash SHA-256-nya. Token berlaku 24 jam, sekali pakai, dan terikat pada alamat email saat dibuat, jadi otomatis tidak berlaku kalau email diganti. Konfirmasi dilakukan lewat `POST` dari halaman `/konfirmasi-email`, bukan `GET`, supaya pemindai tautan di aplikasi email tidak menghabiskan token. Saat konfirmasi, baris akun dikunci, sehingga penggantian email bersamaan tidak bisa mengonfirmasi alamat lain. Masuk dengan email hanya berlaku untuk email yang sudah dikonfirmasi. Pengiriman tautan dibatasi 3 kali per alamat per jam supaya formulir daftar tidak bisa dipakai membanjiri kotak surat orang lain.

## Rahasia

Nilai-nilai berikut di `.env` (lokal) dan di Environment Render (deploy API) tidak boleh dibagikan, di-commit, atau ditampilkan di screenshot:

| Variabel | Kalau bocor |
|---|---|
| `DATABASE_URL` | Seluruh isi database bisa dibaca dan diubah |
| `SUPABASE_SERVICE_ROLE_KEY` | Seluruh Storage (termasuk bukti bayar) dan database lewat API Supabase terbuka |
| `JWT_SECRET` | Orang bisa membuat token login palsu untuk akun mana pun |
| `AI_INTERNAL_KEY` | Layanan AI bisa dipanggil orang lain |
| `PROXY_SECRET` | Orang bisa memalsukan IP untuk melewati batas percobaan login per IP (dipakai di Vercel dan Render) |
| `SMTP_PASS` | Orang bisa mengirim email atas nama toko (penipuan ke pembeli) |
| `OWNER_PASSWORD`, `DEMO_PASSWORD` | Akun pemilik atau akun contoh bisa dimasuki |

- `OWNER_PASSWORD` dan `DEMO_PASSWORD` hanya dibutuhkan saat menjalankan `npm run seed:owner` atau `npm run seed:demo-warung`. Hapus nilainya dari `.env` setelah seed selesai.
- `JWT_SECRET` diisi string acak minimal 32 karakter, misalnya hasil `openssl rand -base64 48`. Mengganti `JWT_SECRET` membuat semua token akses lama tidak berlaku. Sesi tetap berjalan karena token refresh disimpan di database, jadi pengguna tidak perlu login ulang.
- Kalau ada rahasia yang bocor, ganti nilainya di Supabase (reset kata sandi database atau rotasi kunci), lalu perbarui `.env` dan Render.

## Role database

Migrasi 009 membuat role `terabulen_api` dengan hak minimum: hanya bisa membaca dan menulis baris di tabel `public`, bukan superuser, tanpa BYPASSRLS, dan tidak bisa membuat atau menghapus tabel. Semua tabel memakai RLS dengan policy `api_all` khusus role ini. Hak `anon` dan `authenticated` (role REST bawaan Supabase) dicabut, karena aplikasi ini tidak memakai anon key.

Migrasi berikutnya yang membuat tabel baru wajib menambahkan `enable row level security` dan policy `api_all` yang sama. Tes `apps/api/tests/db-role.test.js` gagal kalau ada tabel yang lupa diberi policy.

**Langkah manual (sekali saja, dilakukan pemilik proyek Supabase):**

1. Buat kata sandi acak minimal 32 karakter, misalnya hasil `openssl rand -base64 32 | tr -d '/+='`.
2. Di SQL Editor Supabase, jalankan:
   ```sql
   create role terabulen_api_login login password '<kata sandi tadi>' in role terabulen_api;
   ```
3. Ganti `DATABASE_URL` di `.env` dan di Environment Render. User di URL diganti dari `postgres.vwxuqwyrvpwtwgpryfrp` menjadi `terabulen_api_login.vwxuqwyrvpwtwgpryfrp`, dengan kata sandi baru. Host pooler dan port tetap.
4. Redeploy, lalu cek `GET /api/v1/health`, coba login, dan buka katalog.
5. Setelah berjalan, ganti kata sandi user `postgres` di Supabase (Project Settings → Database), karena kata sandi lama sudah tersimpan di banyak tempat. Kata sandi `postgres` hanya dipakai untuk migrasi lewat SQL Editor.

Kalau langkah 4 gagal, kembalikan `DATABASE_URL` ke user `postgres`. Aplikasi langsung berjalan seperti sebelumnya.

## Batas percobaan login

Hitungan login gagal disimpan di tabel `login_attempts` (migrasi 008), sehingga berlaku untuk semua instance server API. Ada dua batas:
- **Per (IP, akun):** 5 kali gagal dalam 15 menit. Hitungan dihapus saat login berhasil.
- **Per akun dari IP mana pun:** 30 kali gagal dalam 1 jam. Batas ini menahan penebakan yang disebar ke banyak IP. Karena batasnya jauh di atas batas per IP, akun hanya terkunci untuk semua orang kalau memang sedang diserang. Hitungan ini tidak dihapus oleh login yang berhasil.

Setiap percobaan dihitung *sebelum* kata sandi diperiksa (`reserve()`), sehingga banyak login yang dikirim serentak tidak bisa lolos bersama melewati batas. Login yang berhasil mengembalikan jatahnya, jadi yang terhitung tetap hanya percobaan gagal. Percobaan yang ditolak 429 juga tidak memakai jatah, sehingga penyerang yang terus mencoba dari satu IP tidak ikut mengunci akun untuk IP lain.

Akun yang terkunci menerima `429 TOO_MANY_ATTEMPTS` dengan header `Retry-After`. Pemilik toko yang terkunci cukup menunggu sampai jendela waktunya habis.

IP pembeli untuk batas per (IP, akun) ditentukan oleh `clientIp()` di `apps/api/src/lib/rateLimit.js`. Hasil pengukuran di produksi tanggal 9-12-2026:
- **Lewat Vercel:** rewrite Vercel meneruskan `X-Forwarded-For` kiriman pembeli apa adanya, sehingga header ini bisa dipalsukan. Karena itu Vercel menempelkan header `x-proxy-secret` (route di `apps/web/vercel.json`, nilainya dari env `PROXY_SECRET`). Operasi `set` menimpa header palsu dari pembeli. API hanya membaca IP dari `x-vercel-forwarded-for` kalau rahasianya cocok.
- **Langsung ke `*.onrender.com`:** ada 3 proxy di depan API (Cloudflare dan 2 proxy internal Render), jadi `TRUST_PROXY_HOPS=3`. Isian palsu di sebelah kiri diabaikan.

`PROXY_SECRET` harus sama persis di Vercel (Environment Variables proyek web) dan Render, minimal 32 karakter (`openssl rand -hex 32`). Kalau salah satu berubah, ubah keduanya, lalu redeploy Vercel. Kalau Render atau Vercel mengubah susunan proxy, ukur ulang: login salah lewat web dan langsung ke Render, normal dan dengan `X-Forwarded-For` palsu, lalu lihat IP di tabel `login_attempts`.

## Batas daftar akun dan chat

Tabel dan fungsi `reserve()` yang sama juga membatasi dua endpoint yang mahal kalau disalahgunakan:
- **Daftar akun** (`POST /auth/register`): 10 kali per jam per IP. Batas ini dicek sebelum kata sandi di-hash, karena tiap hash scrypt memakan CPU dan memori, dan tiap pendaftaran dengan nama warung mengirim email ke pemilik. Batasnya sengaja longgar karena banyak pembeli memakai HP dengan IP yang dibagi operator (CGNAT).
- **Pesan chat** (`POST /chat/messages`): 30 pesan per 10 menit per akun. Batas ini dicek sebelum layanan AI dipanggil, karena tiap pesan memakai kuota LLM berbayar. Pesan yang ditolak tidak disimpan.

Keduanya dibalas `429 TOO_MANY_REQUESTS` dengan header `Retry-After`. Balasan `409 PHONE_TAKEN` saat daftar sengaja dipertahankan karena pesan "nomor sudah terdaftar" berguna bagi pembeli. Kebocoran nomor terdaftar diredam oleh batas daftar per IP.

## Header HTTP

- **Web** (`apps/web/vercel.json`): HSTS satu tahun, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, dan `Permissions-Policy` (kamera dan mikrofon mati; lokasi hanya untuk halaman sendiri, dipakai di Checkout). CSP hanya mengizinkan sumber dari domain sendiri, ditambah gambar dari Supabase Storage proyek `vwxuqwyrvpwtwgpryfrp`. Font sudah dibundel lewat `@fontsource`, dan build Vite tidak menghasilkan skrip inline.
- **API** (`apps/api/src/app.js`): `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, dan CSP `default-src 'none'`, karena API hanya mengirim JSON. Respons `/auth/*`, `/me`, dan semua permintaan yang membawa `Authorization` memakai `Cache-Control: no-store`.
- Kalau nanti ada sumber luar baru (misalnya peta atau domain Storage lain), tambahkan domain itu secara spesifik ke CSP. Jangan memakai `*` atau `'unsafe-eval'`.

## Fase berikutnya

Butir di bawah ini belum dikerjakan. Setiap butir menunggu keputusan pemilik proyek karena ada biaya atau merupakan fitur baru di luar MVP.

| Butir | Kenapa belum | Yang perlu diputuskan |
|---|---|---|
| Verifikasi nomor HP dengan OTP WhatsApp saat daftar | Butuh layanan berbayar. Ditunda 08-12-2026 | Penyedia dan anggaran |
| Reset kata sandi lewat pemilik (tautan sekali pakai dari dasbor) | Fitur baru, tanpa biaya | Setuju ditambahkan ke scope? |
| 2FA (TOTP) untuk akun pemilik | Fitur baru, tanpa biaya | Setuju ditambahkan ke scope? |
| Audit log aksi pemilik (verifikasi bayar, ubah stok, setujui warung) | Fitur baru, tanpa biaya | Setuju ditambahkan ke scope? |
| Kebijakan Privasi, persetujuan saat daftar, dan hapus akun (UU PDP) | Fitur dan copy baru | Isi kebijakan, perlu disetujui pemilik toko |
| Backup PITR Supabase | Butuh paket berbayar Supabase | Paket Supabase |
| Pemantauan error dan `npm audit` rutin | Belum ada prosesnya | Siapa yang menjalankan dan seberapa sering |
