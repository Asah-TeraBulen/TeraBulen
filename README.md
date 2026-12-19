# Grosir Tera Bulen

Proyek Capstone Asah 2026 · Dicoding × GoTo · Tim A26-CS075

Grosir Tera Bulen adalah toko sembako grosir dan eceran di Cibiru, Bandung. Pembeli biasanya datang langsung ke toko untuk mengetahui harga dan stok.

Melalui website ini, pembeli bisa memeriksa stok, memilih barang, dan memesan dari rumah. Pemilik dapat memeriksa bukti bayar langsung dari pesanan yang bersangkutan.

## Fitur utama

- **Belanja.** Pembeli bisa melihat harga eceran atau harga warung sesuai akun, mengisi keranjang, lalu memilih ambil di toko atau diantar hingga 5 km. Pembeli membayar lewat QRIS dan mengunggah bukti bayar.
- **Dasbor pemilik.** Pemilik bisa memverifikasi pembayaran, memperbarui status pesanan, mengelola produk, menyetujui akun warung, serta memantau produk terlaris dan stok menipis.
- **Tanya toko.** Chatbot menjawab pertanyaan tentang toko dan katalog serta membantu menyusun daftar belanja dari pesan pembeli.

## Arsitektur dan teknologi

```text
Pembeli dan pemilik
        │
        ▼
Web (React 19, Vite, Tailwind CSS 4) · Vercel
        │ /api/v1
        ▼
API (Node.js 22, Express 5, Zod) · Render
        ├── PostgreSQL untuk data toko, akun, dan pesanan
        ├── Supabase Storage untuk gambar dan bukti bayar
        ├── Layanan AI (Python, FastAPI) untuk Tanya toko
        └── SMTP untuk notifikasi email opsional
```

## Menjalankan proyek

Mulai dari [panduan pengembangan web dan API](apps/README.md). Panduan ini mencakup instalasi, konfigurasi, persiapan database, dan cara menjalankan kedua aplikasi. Untuk mencoba tampilan dengan data contoh, gunakan [API simulasi](apps/README.md#api-simulasi).

## Struktur repository

| Folder                                | Isi                                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [apps/](apps/)                        | Website pembeli, dasbor pemilik, dan API utama                                                                                                                                                              |
| [services/ai/](services/ai/README.md) | Layanan chatbot dan panduan menjalankannya                                                                                                                                                                  |
| [database/](database/README.md)       | Migrasi PostgreSQL, data awal, dan panduan pengisian database                                                                                                                                               |
| [data/](data/)                        | [Katalog](data/synthetic/katalog_produk_terabulen.csv) dan [transaksi sintetis](data/synthetic/transaksi_penjualan_terabulen.csv) dari tim Data Science beserta [kamus data](data/dictionary/kamus_data.md) |
| [docs/](docs/)                        | Dokumentasi API, pengujian, dan panduan pengguna                                                                                                                                                            |

## Dokumentasi

- [Panduan pengguna](docs/user-guide/README.md)
- [Kontrak API OpenAPI](docs/api/api-contract.json) dan [koleksi Postman](docs/api/postman-collection.json)
- [Laporan pengujian dan audit](docs/testing/testing-feedback-report.md)

## Tim A26-CS075

| Peran         | Anggota                                         | Tanggung jawab                               |
| ------------- | ----------------------------------------------- | -------------------------------------------- |
| AI Full-Stack | Abdul Karim, Damar Alam, Diah Khairunnisa Maula | Web, API, database, dan deployment           |
| Data Science  | Dimas Raditya Putra Handoko                     | Data sintetis dan analitik                   |
| AI Engineer   | Aulia Safarina Dwi Rahayu, Faiz Abdullah Fawaz  | Layanan chatbot dan pengolahan pesan pesanan |
