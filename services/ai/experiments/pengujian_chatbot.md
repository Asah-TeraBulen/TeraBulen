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
| Sumber data produk | PostgreSQL |
| Model klasifikasi intent | TF-IDF + Logistic Regression |
| Pencarian produk | TF-IDF + Cosine Similarity |
| LLM | Groq API, jika tersedia dan diperlukan |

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

### 3.4 Pertanyaan di Luar Konteks Toko

**Input:**
```json
{
  "message": "Bagaimana cara membuat nasi goreng?",
  "tipe_pembeli": "eceran"
}
```

**Hasil yang diharapkan:**
Chatbot tidak memberikan jawaban yang tidak berkaitan dengan layanan Grosir Tera Bulen dan mengarahkan pelanggan kembali ke topik layanan toko.

**Hasil pengujian:**
Chatbot mengembalikan intent `out_of_scope` dan memberikan jawaban penolakan yang sopan.

**Status:** Berhasil.

## 4. Kesimpulan

Berdasarkan skenario yang telah diuji, chatbot dapat menjalankan fungsi dasar pencarian produk, pengecekan harga dan stok, ekstraksi pesanan, serta penanganan pertanyaan di luar konteks toko.

Pengujian ini masih merupakan pengujian fungsional awal dengan beberapa contoh pesan. Pengujian yang lebih luas, termasuk variasi bahasa pelanggan, typo, pesan ambigu, dan pertanyaan di luar konteks lainnya, masih diperlukan untuk mengevaluasi ketahanan chatbot dalam penggunaan sebenarnya.

## 5. Catatan

Hasil pengujian ini menggambarkan respons chatbot pada skenario yang dicantumkan. Hasil tersebut tidak dapat dianggap sebagai bukti bahwa seluruh variasi pertanyaan pelanggan telah diuji.
