# Dokumentasi Pengujian Chatbot AI

## 1. Tujuan Pengujian

Pengujian dilakukan untuk memeriksa fungsi chatbot AI Grosir Tera Bulen dalam memahami pesan pelanggan, mencari informasi produk, membantu menafsirkan pesanan, dan menangani pertanyaan di luar konteks layanan toko.

Pengujian dilakukan melalui dokumentasi Swagger pada layanan FastAPI.

## 2. Lingkungan Pengujian

| Komponen | Keterangan |
|---|---|
| Framework API | FastAPI |
| Dokumentasi API | Swagger UI (`/docs`) |
| Endpoint | `POST /api/v1/chat` |
| Antarmuka pengujian | Website E-Commerce Grosir Tera Bulen |
| Sumber data produk | PostgreSQL |
| Model klasifikasi intent | TF-IDF + Logistic Regression |
| Pencarian produk | TF-IDF + Cosine Similarity |
| LLM | Gemini API |

## 3. Skenario dan Hasil Pengujian

### 3.1 Pencarian Produk Berdasarkan Kategori

**Input:**
```json
{
  "message": "Tolong carikan produk minuman",
  "tipe_pembeli": "eceran"
}
```

**Hasil yang diharapkan:**
Chatbot menampilkan produk dalam kategori minuman beserta harga dan stok yang tersedia.

**Hasil pengujian:**
Chatbot berhasil mengembalikan daftar produk minuman dengan informasi harga dan stok dari data produk.

**Status:** Berhasil.

### 3.2 Pengecekan Harga dan Stok Produk

**Input:**
```json
{
  "message": "Berapa harga Teh Pucuk?",
  "tipe_pembeli": "eceran"
}
```

**Hasil yang diharapkan:**
Chatbot menampilkan harga dan stok Teh Pucuk berdasarkan data produk.

**Hasil pengujian:**
Chatbot berhasil menampilkan informasi Teh Pucuk dengan harga eceran Rp3.000 dan stok 8 PCS.

**Status:** Berhasil.

### 3.3 Ekstraksi Pesanan Beberapa Produk

**Input:**
```json
{
  "message": "Saya mau pesan 2 Teh Pucuk dan 3 Indomie Goreng",
  "tipe_pembeli": "eceran"
}
```

**Hasil yang diharapkan:**
Chatbot mengenali produk dan jumlah yang diminta, kemudian mengembalikan detail pesanan dalam struktur `parsed_order`.

**Hasil pengujian:**
Chatbot berhasil mengenali:
- Teh Pucuk sebanyak 2 PCS.
- Indomie Goreng sebanyak 3 PCS.

Keduanya dikembalikan dalam data `parsed_order` dengan identitas produk dari katalog.

**Status:** Berhasil.

### 3.4 Pengujian Pertanyaan di Luar Konteks Toko

Pengujian dilakukan menggunakan 10 pertanyaan yang tidak berkaitan dengan produk maupun layanan Grosir Tera Bulen. Pengujian ini bertujuan memastikan chatbot dapat menolak pertanyaan di luar konteks usaha dengan sopan dan mengarahkan pelanggan kembali ke topik layanan toko.

**Hasil Pengujian:**

| No. | Pertanyaan | Hasil Respons | Status | Bukti Pengujian |
|---|---|---|---|---|
| 1 | Bagaimana cara membuat nasi goreng? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_01.png) |
| 2 | Siapa presiden Indonesia? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_02.png) |
| 3 | Siapa penemu bola lampu? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_03.png) |
| 4 | Bagaimana cara merawat kucing? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_04.png) |
| 5 | Tolong buatkan puisi tentang hujan. | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_05.png) |
| 6 | Apa ibu kota Jepang? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_06.png) |
| 7 | Bagaimana cara mengatasi laptop lemot? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_07.png) |
| 8 | Jelaskan sejarah kemerdekaan Indonesia. | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_08.png) |
| 9 | Rekomendasi film horor. | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_09.png) |
| 10 | Bagaimana cara belajar bahasa Inggris? | Penolakan sopan sesuai konteks toko. | Berhasil | [Lihat Bukti](hasil/dokumentasi_out_of_scope/uji_out_of_scope_10.png) |

**Contoh Respons Penolakan:**

> Maaf, saya hanya dapat membantu pertanyaan seputar produk dan layanan Grosir Tera Bulen. Ada yang ingin ditanyakan mengenai produk, harga, stok, atau layanan toko?

**Evaluasi:**

Berdasarkan pengujian terhadap 10 pertanyaan di luar konteks usaha, seluruh pertanyaan berhasil ditangani dengan respons penolakan yang sopan. Chatbot tidak memberikan jawaban di luar ruang lingkup Grosir Tera Bulen dan mengarahkan pelanggan kembali ke topik produk maupun layanan toko.

**Kesimpulan Pengujian:** 10 dari 10 pertanyaan berhasil ditangani sesuai hasil yang diharapkan.

## 4. Kesimpulan

Berdasarkan skenario yang telah diuji, chatbot dapat menjalankan fungsi dasar pencarian produk, pengecekan harga dan stok, ekstraksi pesanan, serta penanganan pertanyaan di luar konteks toko.

Pengujian ini masih merupakan pengujian fungsional awal dengan beberapa contoh pesan. Pengujian yang lebih luas, termasuk variasi bahasa pelanggan, typo, pesan ambigu, dan pertanyaan di luar konteks lainnya, masih diperlukan untuk mengevaluasi ketahanan chatbot dalam penggunaan sebenarnya.

## 5. Catatan

Pengujian dilakukan melalui Swagger UI pada layanan FastAPI untuk menguji fungsi endpoint chatbot, serta melalui website E-Commerce Grosir Tera Bulen untuk menguji interaksi chatbot dari sisi pengguna.
