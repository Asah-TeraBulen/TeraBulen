# Pengembangan Website E-Commerce dengan Integrasi Chatbot Layanan Pelanggan untuk Digitalisasi UMKM

## 1. Latar Belakang dan Permasalahan

Grosir Tera Bulen merupakan UMKM yang bergerak di bidang perdagangan grosir dan eceran di wilayah Cibiru, Bandung. Dalam kegiatan operasionalnya, pelanggan dapat membeli produk secara langsung di toko, sedangkan pelanggan warung dapat melakukan pemesanan melalui WhatsApp.

Pelanggan membutuhkan informasi mengenai nama dan kategori produk, harga eceran, harga grosir, serta ketersediaan stok. Selain itu, pesan pelanggan dapat berupa pertanyaan produk, pemesanan, keluhan, maupun pertanyaan umum.

Untuk membantu proses pelayanan tersebut, tim A26-CS075 mengembangkan website e-commerce yang dilengkapi chatbot layanan pelanggan berbasis AI. Chatbot dirancang untuk mengklasifikasikan pesan pelanggan, mencari informasi produk, membantu menafsirkan pesanan, dan memberikan respons sesuai konteks layanan Grosir Tera Bulen.

## 2. Tujuan Pengembangan AI

Komponen AI dikembangkan untuk mendukung beberapa kebutuhan berikut:

- Mengklasifikasikan pesan pelanggan ke dalam empat kategori intent: `produk`, `pemesanan`, `keluhan`, dan `lainnya`.
- Mencari produk berdasarkan nama atau kata kunci menggunakan TF-IDF dan Cosine Similarity.
- Membantu menafsirkan pesan pesanan yang ambigu menggunakan LLM melalui Gemini API apabila tersedia.
- Menyediakan pencarian tambahan menggunakan kombinasi pencocokan kata kunci dan TF-IDF untuk kueri produk tertentu.
- Menggunakan PostgreSQL sebagai sumber data produk, harga, dan stok pada implementasi aplikasi.

## 3. Sumber Data dan Penggunaannya

Data yang digunakan berasal dari pengolahan data internal proyek dan data operasional UMKM Grosir Tera Bulen.

| Dataset | Sumber | Penggunaan |
|---|---|---|
| `katalog_produk_terabulen.csv` | Data IPOS 4.0 yang diolah oleh tim Data Science | Referensi katalog produk untuk pengembangan dan pengujian |
| `katalog_produk_terabulen.json` | Hasil pengolahan data IPOS 4.0 | Data katalog dalam format JSON |
| `intent_train.csv` | Dataset sintetis yang disiapkan tim Data Science | Data pelatihan klasifikasi intent (192 data) |
| `intent_test.csv` | Dataset sintetis yang disiapkan tim Data Science | Data pengujian klasifikasi intent (48 data) |

### 3.1 Data Katalog Produk

Data katalog berasal dari laporan penjualan IPOS 4.0 Grosir Tera Bulen periode 1 Oktober–30 November 2026. Data diolah oleh tim Data Science dan mencakup 32 produk dari lima kategori:

- Sembako dan kebutuhan pokok.
- Sabun dan kebutuhan rumah tangga.
- Makanan dan mie instan.
- Minuman dan kopi sachet.
- Rokok.

File katalog CSV dan JSON digunakan untuk kebutuhan pengembangan dan pengujian. Pada implementasi aplikasi, PostgreSQL/Supabase menjadi sumber data produk, harga, dan stok.

Layanan AI mengambil data produk aktif dari PostgreSQL melalui `database.py`. Data yang digunakan mencakup ID produk, kode produk, nama produk, nama alternatif dari IPOS, kategori, satuan, harga eceran, harga grosir, dan stok.

Data katalog dimuat ketika chatbot diinisialisasi. Dengan demikian, perubahan data di database tidak otomatis dimuat ulang pada setiap pesan, melainkan mengikuti proses pemuatan ulang chatbot.

### 3.2 Dataset Klasifikasi Intent

Dataset intent dibuat secara sintetis menggunakan pola pertanyaan pelanggan dalam konteks Grosir Tera Bulen karena belum tersedia riwayat percakapan chatbot yang dapat digunakan sebagai dataset pelatihan.

Dataset terdiri dari empat kelas:

| Intent | Keterangan |
|---|---|
| `produk` | Pertanyaan mengenai nama produk, harga, stok, dan ketersediaan |
| `pemesanan` | Pesan pelanggan yang berisi keinginan atau detail pemesanan |
| `keluhan` | Keluhan mengenai produk, transaksi, atau pengiriman |
| `lainnya` | Salam, lokasi toko, jam operasional, dan pertanyaan umum |

Pembagian dataset yang digunakan:

| Dataset | Jumlah Data | Distribusi per Kelas |
|---|---:|---:|
| Training | 192 | 48 data |
| Testing | 48 | 12 data |
| Total | 240 | 60 data |

Pembagian data menggunakan dataset training dan testing yang telah disiapkan oleh tim Data Science.

## 4. Preprocessing Data

Preprocessing dilakukan untuk menyeragamkan teks sebelum digunakan dalam proses klasifikasi intent dan pencarian produk.

Tahapan normalisasi teks yang digunakan dalam implementasi meliputi:

- Mengubah teks menjadi huruf kecil.
- Menghapus tanda baca dan karakter yang tidak diperlukan, termasuk emoji.
- Mengurangi karakter berulang pada kata.
- Menyeragamkan beberapa kata tidak baku menggunakan kamus normalisasi.
- Menghapus kata sapaan tertentu agar teks lebih terfokus pada maksud pesan.

Selain preprocessing teks, data katalog juga dibersihkan dan divalidasi, antara lain dengan memeriksa kolom yang diperlukan, menghapus kode produk duplikat, mengonversi nilai harga dan stok ke format numerik, serta menghapus data yang tidak memenuhi ketentuan.

Fungsi preprocessing digunakan bersama oleh proses eksperimen dan implementasi chatbot agar pengolahan teks tetap konsisten.

## 5. Pengembangan Model AI

### 5.1 Klasifikasi Intent

Klasifikasi intent menggunakan pendekatan TF-IDF untuk mengubah teks menjadi representasi numerik, kemudian menggunakan Logistic Regression untuk memprediksi kategori pesan pelanggan.

Konfigurasi model yang digunakan:

- TF-IDF dengan `ngram_range=(1, 2)`.
- Logistic Regression dengan `max_iter=2000`.
- Empat kelas intent: `produk`, `pemesanan`, `keluhan`, dan `lainnya`.

Model dilatih menggunakan `intent_train.csv` ketika objek chatbot diinisialisasi. Pada implementasi saat ini, model klasifikasi dibentuk saat aplikasi memuat chatbot, bukan menggunakan file model hasil penyimpanan seperti `.pkl` atau `.joblib`.

### 5.2 Pencarian Produk

Pencarian produk utama menggunakan TF-IDF berbasis karakter dan Cosine Similarity untuk menghitung kemiripan antara kueri pelanggan dengan informasi produk.

Konfigurasi pencarian produk meliputi:

- `TfidfVectorizer` dengan `analyzer="char_wb"`.
- Rentang karakter n-gram `(2, 4)`.
- Cosine Similarity untuk menghitung skor kemiripan.
- Ambang batas pencarian default sebesar `0.30`.
- Penyaringan kata umum yang tidak banyak membantu pencarian produk.

Pencarian juga dilengkapi pencocokan kata untuk membantu menangani variasi penulisan, salah ketik, dan singkatan. Mekanisme ini menggunakan pencocokan kata, perbandingan kemiripan karakter, serta kerangka konsonan untuk membantu menemukan nama produk yang dimaksud.

Hasil pencarian kemudian digunakan untuk menampilkan informasi produk yang sesuai dengan data katalog yang dimuat dari PostgreSQL.

### 5.3 Pencarian Tambahan Berbasis Hybrid Retrieval

Selain pencarian produk utama, chatbot menggunakan fungsi `hybrid_search()` dari `rag.py` sebagai pencarian tambahan untuk kueri tertentu, terutama pencarian beberapa produk sekaligus dan pencarian kategori atau subkategori.

Pendekatan ini menggabungkan dua metode:

- Pencocokan kata kunci.
- Kemiripan TF-IDF menggunakan Cosine Similarity.

Perhitungan skor gabungan menggunakan bobot 45% untuk pencocokan kata kunci dan 55% untuk skor TF-IDF.

Hasil pencarian tambahan dipetakan kembali ke data produk yang dimuat oleh chatbot agar identitas produk, harga, dan stok tetap mengacu pada sumber data aplikasi.

**Catatan implementasi:** pendekatan yang aktif saat ini merupakan hybrid retrieval untuk membantu pencarian produk, bukan RAG generatif yang mengirim konteks hasil retrieval kepada LLM untuk menghasilkan seluruh jawaban chatbot. Fungsi `rag_chat()` dan `siapkan_konteks()` pada `rag.py` belum digunakan dalam alur chatbot FastAPI yang aktif.

### 5.4 Generative AI dan Interpretasi Pesanan

Integrasi Large Language Model (LLM) menggunakan Gemini API melalui client OpenAI-compatible. LLM tidak digunakan untuk menghasilkan seluruh jawaban chatbot.

Penggunaan LLM difokuskan untuk membantu menafsirkan pesan pesanan yang masih ambigu, misalnya ketika parser lokal belum dapat memastikan produk atau jumlah yang dimaksud pelanggan.

Alur pemrosesan pesanan:

1. Chatbot mencoba memproses pesan menggunakan parser pesanan lokal.
2. Hasil parser diperiksa untuk mengetahui apakah terdapat produk atau jumlah yang masih ambigu.
3. Jika hasilnya masih meragukan dan LLM tersedia, chatbot meminta bantuan LLM untuk menafsirkan pesanan.
4. Hasil interpretasi diproses kembali menggunakan mekanisme penyusunan pesanan chatbot.
5. Jika LLM tidak tersedia atau mengalami kegagalan, chatbot tetap menggunakan hasil parser lokal yang tersedia.

LLM membantu interpretasi pesan, sedangkan pencocokan produk dan informasi harga serta stok tetap mengacu pada data produk aplikasi.

Provider dan model LLM ditentukan melalui konfigurasi environment variable yang dibaca oleh `llm.py`. Gemini digunakan sebagai provider utama. Jika LLM tidak tersedia, chatbot tetap dapat berjalan menggunakan mekanisme lokal.

### 5.5 Aturan Respons dan Penanganan Pertanyaan di Luar Konteks

Chatbot dilengkapi aturan respons untuk menangani salam, informasi layanan toko, keluhan, serta pertanyaan yang tidak sesuai dengan konteks Grosir Tera Bulen.

Jika pesan tidak dapat ditangani sebagai pertanyaan produk, pesanan, atau layanan toko, chatbot memberikan respons penolakan secara sopan dan mengarahkan pelanggan kembali ke topik layanan toko.

Mekanisme ini digunakan sebagai pembatas agar chatbot tidak memberikan jawaban yang tidak berkaitan dengan kebutuhan pelanggan.

## 6. Perbandingan Model Klasifikasi Intent

Eksperimen dilakukan untuk membandingkan dua konfigurasi model dengan dataset training dan testing yang sama.

Model yang dibandingkan:

1. TF-IDF + Logistic Regression.
2. TF-IDF + Multinomial Naive Bayes.

Pengujian menggunakan 192 data training dan 48 data testing. Evaluasi dilakukan menggunakan Accuracy, Precision Macro, Recall Macro, dan F1-Score Macro.

### 6.1 Hasil Perbandingan

| Model | Accuracy | Precision Macro | Recall Macro | F1-Score Macro |
|---|---:|---:|---:|---:|
| TF-IDF + Logistic Regression | **87,50%** | **88,80%** | **87,50%** | **87,40%** |
| TF-IDF + Multinomial Naive Bayes | 85,42% | 85,48% | 85,42% | 85,17% |

### 6.2 Pemilihan Model

Berdasarkan hasil pengujian, TF-IDF + Logistic Regression memperoleh nilai tertinggi pada keempat metrik evaluasi dibandingkan Multinomial Naive Bayes.

Oleh karena itu, Logistic Regression dipilih sebagai model klasifikasi intent yang digunakan pada implementasi chatbot.

Hasil pengujian menunjukkan bahwa model mampu mengklasifikasikan sebagian besar pesan pada dataset testing dengan baik. Namun, dataset masih relatif kecil dan bersifat sintetis sehingga evaluasi menggunakan percakapan pelanggan nyata tetap diperlukan untuk mengetahui performa model dalam penggunaan sebenarnya.

### 6.3 Dokumentasi Hasil Eksperimen

Hasil eksperimen disimpan dalam direktori `services/ai/experiments/hasil/`:

- `perbandingan_model_intent.csv`: hasil perbandingan metrik kedua model.
- `classification_report.csv`: hasil evaluasi setiap kelas intent.

Kode eksperimen perbandingan model terdapat pada `services/ai/experiments/perbandingan_intent.py`.
Dokumentasi peningkatan kinerja model klasifikasi intent dapat dilihat pada:

[`experiments/peningkatan_kinerja_model.md`](experiments/peningkatan_kinerja_model.md)

## 7. Implementasi dan Integrasi REST API

Layanan AI dikembangkan menggunakan FastAPI dan menyediakan REST API yang digunakan oleh backend aplikasi.

Endpoint utama chatbot:

`POST /api/v1/chat`

Alamat layanan yang tercantum dalam konfigurasi integrasi:

| Komponen | URL |
|---|---|
| URL Service | https://ai-zeta-lovat-61.vercel.app |
| Dokumentasi Swagger | https://ai-zeta-lovat-61.vercel.app/docs |
| Endpoint Chatbot | `POST /api/v1/chat` |

Backend Full-Stack menggunakan `AI_SERVICE_URL` untuk meneruskan pesan pelanggan ke layanan AI.

### 7.1 Format Request

Request chatbot menerima beberapa field berikut:

| Field | Keterangan |
|---|---|
| `message` | Pesan pelanggan, wajib diisi, maksimal 500 karakter |
| `chat_history` | Daftar pesan sebelumnya dengan role `user` atau `assistant` |
| `tipe_pembeli` | Jenis pembeli: `eceran`, `warung`, atau `owner`; default `eceran` |

Contoh request:

```json
{
  "message": "Berapa harga Teh Pucuk?",
  "chat_history": [],
  "tipe_pembeli": "eceran"
}
```

### 7.2 Format Response

Response berhasil memiliki struktur berikut:

| Field | Keterangan |
|---|---|
| `status` | Status pemrosesan |
| `message` | Pesan yang dikirim pelanggan |
| `reply` | Balasan chatbot |
| `intent` | Kategori intent hasil pemetaan API |
| `products` | Daftar referensi ID produk |
| `parsed_order` | Daftar produk dan jumlah hasil interpretasi pesanan |

Pemetaan intent internal ke intent API:

| Intent Internal | Intent API |
|---|---|
| `produk` | `product_info` |
| `pemesanan` | `order_parse` |
| `keluhan` | `out_of_scope` |
| Salam tertentu | `greeting` |
| Selain itu | `out_of_scope` |

API juga menangani input tidak valid melalui respons HTTP 422. Jika terjadi gangguan saat pemrosesan chatbot, layanan mengembalikan respons dengan `status: error`.

**Catatan implementasi:**

- Field `chat_history` sudah diterima oleh FastAPI, tetapi belum digunakan dalam proses pemrosesan jawaban chatbot.
- Backend mengirim header `X-Internal-Key` jika `AI_INTERNAL_KEY` tersedia. Namun, validasi header tersebut belum diterapkan pada FastAPI, sehingga belum dapat dianggap sebagai mekanisme autentikasi yang aktif.
- Penanganan error internal pada FastAPI saat ini dapat mengembalikan `status: error` dengan HTTP 200. Backend memeriksa isi respons dan mengubah kegagalan layanan menjadi `503 CHAT_UNAVAILABLE`.
- Backend memvalidasi kembali referensi produk dan pesanan serta mengambil data produk dari database. Harga dan stok tidak hanya mengandalkan isi respons AI.

### 7.3 Dokumentasi Pengujian Chatbot

Pengujian fungsional awal dilakukan melalui Swagger UI pada layanan FastAPI.

Skenario pengujian mencakup:

- Pencarian produk berdasarkan kategori.
- Pencarian informasi harga dan stok produk.
- Interpretasi pesan pemesanan beberapa produk.
- Penanganan pertanyaan di luar konteks layanan toko.

Dokumentasi skenario dan hasil pengujian dapat dilihat pada:

[`experiments/pengujian_chatbot.md`](experiments/pengujian_chatbot.md)

Pengujian tersebut merupakan pengujian awal berdasarkan skenario yang didokumentasikan. Pengujian dengan variasi pesan pelanggan yang lebih luas masih diperlukan.

## 8. Teknologi dan Library

| Teknologi / Library | Penggunaan |
|---|---|
| Python | Bahasa pemrograman pengembangan AI |
| Pandas | Pengolahan dataset dan data katalog |
| NumPy | Operasi numerik |
| Scikit-learn | TF-IDF, Logistic Regression, Multinomial Naive Bayes, Cosine Similarity, dan evaluasi model |
| FastAPI | Pembuatan REST API layanan AI |
| Uvicorn | Menjalankan aplikasi FastAPI |
| OpenAI Python SDK | Client API dengan format OpenAI-compatible untuk mengakses Gemini API |
| Google Gemini API | Provider LLM untuk membantu interpretasi pesan pesanan |
| Pydantic | Validasi skema request dan data API |
| psycopg2-binary | Koneksi Python ke PostgreSQL |
| python-dotenv | Membaca konfigurasi dari file environment |

Dependensi yang digunakan tercantum dalam `requirements.txt`.

## 9. Konfigurasi Environment

Layanan AI menggunakan environment variable untuk menyimpan konfigurasi koneksi database dan akses LLM.

| Variabel | Fungsi |
|---|---|
| `DATABASE_URL` | URL koneksi database PostgreSQL |
| `LLM_PROVIDER` | Menentukan provider LLM yang digunakan, yaitu `gemini` |
| `GEMINI_API_KEY` | API key untuk mengakses Gemini API |
| `LLM_MODEL_GEMINI` | Menentukan model Gemini yang digunakan |

Contoh konfigurasi environment:

```env
LLM_PROVIDER=gemini
LLM_MODEL_GEMINI=gemini-3.5-flash-lite
GEMINI_API_KEY=

DATABASE_URL=
```

Nilai environment variable disimpan pada konfigurasi lokal atau pengaturan layanan deployment dan tidak dicantumkan dalam repository untuk menjaga keamanan kredensial.

Nama variabel harus mengikuti konfigurasi yang dibaca oleh implementasi `llm.py`. API key asli tidak boleh dimasukkan ke dalam repository.

## 10. Sumber Referensi

### Sumber Data Internal Proyek

- Laporan penjualan IPOS 4.0 Grosir Tera Bulen periode 1 Oktober–30 November 2026.
- Dataset sintetis klasifikasi intent yang disiapkan oleh tim Data Science.
- Data katalog produk hasil pengolahan tim Data Science.
- PostgreSQL/Supabase sebagai sumber data produk pada implementasi aplikasi.

### Dokumentasi Library dan API

- [Scikit-learn](https://scikit-learn.org/stable/)
- [Pandas](https://pandas.pydata.org/docs/)
- [NumPy](https://numpy.org/doc/)
- [FastAPI](https://fastapi.tiangolo.com/)
- [Uvicorn](https://www.uvicorn.org/)
- [Psycopg](https://www.psycopg.org/docs/)
- [Python-dotenv](https://pypi.org/project/python-dotenv/)
- [OpenAI Python SDK](https://github.com/openai/openai-python)
- [Pydantic](https://docs.pydantic.dev/)
- [Google AI for Developers](https://ai.google.dev/gemini-api)

---

**Tim Capstone A26-CS075 — Asah 2026**
