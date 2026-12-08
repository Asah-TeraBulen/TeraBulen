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

Nilai-nilai berikut di `.env` (lokal) dan di Environment Variables Vercel (deploy) tidak boleh dibagikan, di-commit, atau ditampilkan di screenshot:

| Variabel | Kalau bocor |
|---|---|
| `DATABASE_URL` | Seluruh isi database bisa dibaca dan diubah |
| `SUPABASE_SERVICE_ROLE_KEY` | Seluruh Storage (termasuk bukti bayar) dan database lewat API Supabase terbuka |
| `JWT_SECRET` | Orang bisa membuat token login palsu untuk akun mana pun |
| `AI_INTERNAL_KEY` | Layanan AI bisa dipanggil orang lain |
| `OWNER_PASSWORD`, `DEMO_PASSWORD` | Akun pemilik atau akun contoh bisa dimasuki |

- `OWNER_PASSWORD` dan `DEMO_PASSWORD` hanya dibutuhkan saat menjalankan `npm run seed:owner` atau `npm run seed:demo-warung`. Hapus nilainya dari `.env` setelah seed selesai.
- `JWT_SECRET` diisi string acak minimal 32 karakter, misalnya hasil `openssl rand -base64 48`. Mengganti `JWT_SECRET` membuat semua token akses lama tidak berlaku. Sesi tetap berjalan karena token refresh disimpan di database, jadi pengguna tidak perlu login ulang.
- Kalau ada rahasia yang bocor, ganti nilainya di Supabase (reset kata sandi database atau rotasi kunci), lalu perbarui `.env` dan Vercel.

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
