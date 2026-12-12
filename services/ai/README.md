# Pengembangan Website E-Commerce dengan Integrasi Chatbot Layanan Pelanggan untuk Digitalisasi UMKM

## 1. Latar Belakang dan Permasalahan

Grosir Tera Bulen merupakan UMKM yang bergerak di bidang perdagangan grosir dan eceran di wilayah Cibiru, Bandung. Dalam kegiatan operasionalnya, pelanggan dapat membeli produk secara langsung di toko, sedangkan pelanggan warung dapat melakukan pemesanan melalui WhatsApp.

Pelanggan membutuhkan informasi mengenai nama dan kategori produk, harga eceran, harga grosir, serta ketersediaan stok. Selain itu, pesan pelanggan dapat berupa pertanyaan produk, pemesanan, keluhan, maupun pertanyaan umum.

Untuk membantu proses pelayanan tersebut, tim A26-CS075 mengembangkan website e-commerce yang dilengkapi chatbot layanan pelanggan berbasis AI. Chatbot dirancang untuk membantu memahami pesan pelanggan, mencari informasi produk, dan memberikan jawaban berdasarkan konteks data toko.

## 2. Tujuan Pengembangan AI

Komponen AI dikembangkan untuk mendukung beberapa kebutuhan berikut:

- Mengklasifikasikan pesan pelanggan ke dalam empat kategori intent: `produk`, `pemesanan`, `keluhan`, dan `lainnya`.
- Mencari produk berdasarkan nama atau kata kunci menggunakan TF-IDF dan Cosine Similarity.
- Menyediakan jawaban generatif menggunakan Groq API dengan konteks informasi toko dan produk.
- Menggunakan data PostgreSQL sebagai sumber informasi produk, harga, dan stok agar jawaban mengikuti data aplikasi.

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

Preprocessing dilakukan untuk menyeragamkan teks sebelum digunakan dalam proses klasifikasi intent dan pencarian produk. Proses preprocessing diterapkan secara konsisten pada tahap eksperimen maupun implementasi chatbot.

Tahapan preprocessing teks meliputi:

- Mengubah seluruh teks menjadi huruf kecil (*lowercase*).
- Menghapus tanda baca dan emoji.
- Menangani karakter atau huruf yang ditulis berulang.
- Menormalisasi kata tidak baku dan singkatan menggunakan kamus slang.
- Menghapus kata sapaan yang tidak memberikan informasi penting.
- Melakukan masking nama produk pada teks intent agar model lebih berfokus pada pola pesan pelanggan.
- Melakukan normalisasi angka sesuai kebutuhan klasifikasi intent.

Pada data katalog produk, preprocessing meliputi:

- Memvalidasi keberadaan kolom wajib.
- Menyeragamkan format nama produk, kode item, kategori, dan satuan.
- Menghapus kode item duplikat.
- Memvalidasi harga dan stok serta membuang data yang tidak valid.
- Memperkaya teks pencarian menggunakan nama produk, nama alternatif, kategori, sinonim kategori, dan satuan.

Fungsi preprocessing disimpan dalam `preprocessing.py` dan digunakan bersama oleh proses eksperimen serta implementasi chatbot agar pengolahan data tetap konsisten.

## 5. Pengembangan Model AI

### 5.1 Klasifikasi Intent

Klasifikasi intent menggunakan pendekatan TF-IDF untuk mengubah teks menjadi representasi numerik, kemudian menggunakan Logistic Regression untuk memprediksi kategori pesan pelanggan.

Konfigurasi model yang digunakan:

- TF-IDF dengan `ngram_range=(1, 2)`.
- Logistic Regression dengan `max_iter=2000`.
- Empat kelas intent: `produk`, `pemesanan`, `keluhan`, dan `lainnya`.

### 5.2 Pencarian Produk

Pencarian produk menggunakan TF-IDF dan Cosine Similarity untuk menghitung kemiripan antara kata kunci pelanggan dengan informasi nama produk.

Hasil pencarian digunakan untuk membantu menemukan produk yang sesuai dengan pertanyaan pelanggan.

### 5.3 Generative AI dan Konteks Produk

Fitur generative AI menggunakan Groq API untuk menghasilkan jawaban chatbot berdasarkan instruksi dan konteks yang diberikan.

Pengembangan chatbot menerapkan pendekatan retrieval-augmented generation (RAG), yaitu mengambil informasi yang relevan terlebih dahulu sebelum informasi tersebut digunakan sebagai konteks oleh model bahasa.

Informasi produk, harga, dan stok mengacu pada sumber data aplikasi, yaitu PostgreSQL/Supabase. Prompt dirancang agar chatbot menjawab sesuai konteks Grosir Tera Bulen dan tidak mengarang informasi yang tidak tersedia.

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

Oleh karena itu, Logistic Regression dipilih sebagai model klasifikasi intent yang digunakan pada implementasi chatbot terstruktur.

Hasil pengujian menunjukkan bahwa model mampu mengklasifikasikan sebagian besar pesan pada dataset testing dengan baik. Namun, dataset masih relatif kecil dan bersifat sintetis sehingga evaluasi menggunakan percakapan pelanggan nyata tetap diperlukan untuk mengetahui performa model dalam penggunaan sebenarnya.

### 6.3 Dokumentasi Hasil Eksperimen

Hasil eksperimen disimpan dalam direktori `services/ai/experiments/hasil/`:

- `perbandingan_model_intent.csv`: hasil perbandingan metrik kedua model.
- `classification_report.csv`: hasil evaluasi setiap kelas intent.

## 7. Implementasi dan Integrasi REST API

Layanan AI dikembangkan menggunakan FastAPI dan dideploy agar dapat diakses oleh backend aplikasi melalui REST API.

Layanan AI telah diintegrasikan dengan backend Full-Stack dan diuji melalui website e-commerce Grosir Tera Bulen.

Informasi layanan AI:

| Komponen | URL |
|---|---|
| URL Service | https://ai-zeta-lovat-61.vercel.app |
| Dokumentasi Swagger | https://ai-zeta-lovat-61.vercel.app/docs |
| Endpoint Chatbot | `POST https://ai-zeta-lovat-61.vercel.app/api/v1/chat` |

Backend Full-Stack menggunakan endpoint tersebut untuk meneruskan pesan pelanggan ke layanan AI dan menerima balasan chatbot yang ditampilkan melalui website.

Dokumentasi Swagger digunakan untuk melihat spesifikasi endpoint dan mencoba request API.

Struktur layanan AI berada di direktori `services/ai/`.

### 7.1 Konfigurasi Deployment

Layanan AI dideploy menggunakan Vercel dengan konfigurasi berikut:

| Konfigurasi | Nilai |
|---|---|
| Framework Preset | FastAPI |
| Root Directory | `services/ai` |
| Build Command | `pip install -r requirements.txt` |
| Production Branch | `main` |

Environment variable yang perlu disiapkan pada pengaturan project Vercel:

| Variabel | Fungsi |
|---|---|
| `GROQ_API_KEY` | Menyimpan API key untuk mengakses layanan Groq |
| `GROQ_MODEL` | Menentukan model generatif yang digunakan |
| `DATABASE_URL` | Menyimpan URL koneksi database PostgreSQL |

Nilai environment variable disimpan melalui pengaturan Vercel dan tidak dicantumkan dalam repository untuk menjaga keamanan kredensial.

Setiap pembaruan kode pada branch `main` dapat memicu proses deployment baru melalui integrasi Git Vercel.

## 8. Teknologi dan Library

| Teknologi / Library | Penggunaan |
|---|---|
| Python | Bahasa pemrograman pengembangan AI |
| Pandas | Pengolahan dataset dan data katalog |
| NumPy | Operasi numerik |
| Scikit-learn | TF-IDF, Logistic Regression, Multinomial Naive Bayes, Cosine Similarity, dan evaluasi model |
| FastAPI | Pembuatan REST API layanan AI |
| Uvicorn | Menjalankan aplikasi FastAPI |
| Groq Python SDK | Integrasi dengan Groq API |
| OpenAI Python SDK | Client untuk API yang kompatibel dengan format OpenAI |
| Pydantic | Validasi skema request dan data API |
| psycopg2-binary | Koneksi Python ke PostgreSQL |
| python-dotenv | Membaca konfigurasi dari file environment |

## 9. Sumber Referensi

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
- [Groq Python SDK](https://github.com/groq/groq-python)
- [OpenAI Python SDK](https://github.com/openai/openai-python)
- [Pydantic](https://docs.pydantic.dev/)
- [Groq API Documentation](https://console.groq.com/docs)

---

**Tim Capstone A26-CS075 — Asah 2026**
