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

Preprocessing dilakukan untuk menyeragamkan teks sebelum digunakan dalam proses klasifikasi intent dan pencarian produk.

Tahapan preprocessing meliputi:

- Membersihkan dan menormalisasi teks.
- Menyeragamkan format huruf.
- Mengolah teks agar dapat digunakan oleh TF-IDF.
- Membersihkan dan memvalidasi data katalog produk.
- Memastikan data yang digunakan memiliki kolom dan nilai yang diperlukan.

Fungsi preprocessing digunakan bersama oleh proses eksperimen dan implementasi chatbot agar pengolahan teks tetap konsisten.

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

Peningkatan Model Klasifikasi Intent

1. Metode Evaluasi

Dataset training hanya berisi 192 data (48 per kelas), sehingga hasil pada satu pembagian data mudah berubah. Agar kesimpulan tidak bias:

Penyetelan dan pemilihan teknik hanya memakai data training melalui validasi silang. Data testing tidak dipakai untuk memilih konfigurasi.
Validasi silang: Stratified K-Fold 5 lipatan diulang 5 kali (25 fold). Hasil dilaporkan sebagai rata-rata ± simpangan baku.
Augmentasi hanya diterapkan pada data latih di tiap fold. Data validasi tetap data asli, sehingga tidak ada salinan hasil augmentasi yang bocor ke data validasi.
Estimasi untuk model hasil penyetelan memakai nested cross-validation, karena skor terbaik dari pencarian parameter cenderung terlalu optimis jika dilaporkan langsung.
Metrik utama: F1-Score Macro.
2. Penyetelan Hyperparameter

Pencarian memakai GridSearchCV pada pipeline TF-IDF + Logistic Regression dengan 108 kombinasi:

Parameter	Nilai yang diuji
Jenis TF-IDF	kata (word) dan karakter (char_wb)
ngram_range	kata: (1,1), (1,2), (1,3); karakter: (2,4), (2,5), (3,5)
sublinear_tf	False, True
min_df	1, 2 (khusus kata)
C	0,1; 1; 3; 10; 30; 100

Konfigurasi terbaik: TF-IDF kata, ngram_range=(1, 1), sublinear_tf=True, C=30, dengan F1 Macro validasi silang 90,55%.

Selisihnya sangat tipis dengan konfigurasi lain: peringkat 2 dan 3 (TF-IDF karakter) mencapai 90,49%, sedangkan simpangan baku antar fold sekitar 3–5%. Perbedaan antar konfigurasi teratas berada dalam rentang noise.

Untuk Multinomial Naive Bayes, konfigurasi terbaik (alpha=0,3, ngram_range=(1, 2), sublinear_tf=True) memberi F1 Macro validasi silang 81,23%, dibanding 80,54% pada konfigurasi awal.

Pengaruh terhadap model (nested cross-validation, fold identik)
Model	Accuracy	Precision Macro	Recall Macro	F1-Score Macro
LR konfigurasi awal (ngram_range=(1,2), C=1)	90,13%	91,14%	90,06%	90,07% ± 4,04%
LR hasil penyetelan hyperparameter	88,80%	89,67%	88,83%	88,75% ± 4,06%

Pada estimasi tanpa bias, model hasil penyetelan tidak lebih baik dari konfigurasi awal (selisih F1 Macro −1,32 poin persentase, masih dalam satu simpangan baku). Konfigurasi terbaik tidak konsisten dipilih di setiap fold, sehingga keunggulan 0,75 poin pada validasi silang biasa (90,55% vs 89,80%) tidak dapat dianggap peningkatan nyata.

3. Augmentasi Data

Tiga teknik augmentasi teks diuji pada data yang sudah dinormalisasi:

Teknik	Cara kerja
Random deletion	Menghapus kata secara acak dengan peluang 12% (minimal 3 kata tersisa)
Random swap	Menukar posisi dua kata secara acak
Synonym replacement	Mengganti hingga 2 kata dengan sinonim dari kamus domain (mis. pesan ↔ order, kirim ↔ antar, rusak ↔ cacat)

Augmentasi slang (mis. tidak → gak) tidak dipakai, karena normalisasi di preprocessing.py mengembalikan kata-kata tersebut ke bentuk baku sehingga tidak menghasilkan data baru.

Hasil (F1 Macro validasi silang, 25 fold; Δ = selisih terhadap skenario tanpa augmentasi pada konfigurasi yang sama):

Konfigurasi	Skenario	Accuracy	F1 Macro	Δ F1 (poin)
LR awal	Tanpa augmentasi	89,88%	89,80%	–
LR awal	Random deletion ×2	88,33%	88,20%	−1,59
LR awal	Random swap ×2	89,37%	89,29%	−0,51
LR awal	Synonym replacement ×2	88,86%	88,72%	−1,08
LR awal	Gabungan 3 teknik ×1	89,37%	89,22%	−0,58
LR awal	Gabungan 3 teknik ×3	89,26%	89,17%	−0,63
LR hasil penyetelan	Tanpa augmentasi	90,61%	90,55%	–
LR hasil penyetelan	Random deletion ×2	89,04%	88,85%	−1,70
LR hasil penyetelan	Random swap ×2	90,19%	90,14%	−0,41
LR hasil penyetelan	Synonym replacement ×2	90,20%	90,14%	−0,41
LR hasil penyetelan	Gabungan 3 teknik ×1	89,89%	89,81%	−0,74
LR hasil penyetelan	Gabungan 3 teknik ×3	90,30%	90,21%	−0,34

Seluruh skenario augmentasi menghasilkan F1 Macro yang sama atau sedikit lebih rendah dibanding tanpa augmentasi, baik pada konfigurasi awal maupun hasil penyetelan. Random deletion memberi penurunan terbesar. Rincian per skenario (termasuk jumlah fold yang lebih baik/sama/lebih buruk) ada di hasil/hasil_augmentasi.csv.

4. Kesimpulan
Tidak ada teknik yang terbukti meningkatkan model pada data ini. Penyetelan hyperparameter dan augmentasi tidak mengungguli konfigurasi awal secara konsisten, dan semua perbedaan berada dalam kisaran noise antar fold (±4%).
Konfigurasi chatbot tidak diubah. Tetap TF-IDF ngram_range=(1, 2) + Logistic Regression C=1 tanpa augmentasi, karena sama baiknya dan lebih sederhana. Mengganti konfigurasi tanpa bukti peningkatan juga berisiko mengubah sebaran probabilitas (predict_proba) yang dipakai chatbot.
Dugaan penyebab (belum diuji langsung): dataset sintetis dibuat dari pola kalimat yang relatif seragam sehingga model awal sudah mencapai batas yang bisa dipelajari. Augmentasi hanya membuat variasi dari kalimat yang sama, bukan ragam bahasa pelanggan yang sebenarnya. Pada kalimat pendek (rata-rata ±9 kata), menghapus atau menukar kata juga bisa menghilangkan kata kunci pembeda seperti pesan, harga, atau rusak.
Langkah lanjutan yang lebih menjanjikan: menambah data nyata (riwayat percakapan pelanggan lewat WhatsApp atau website), bukan menambah parameter atau augmentasi sintetis.
5. Cara Menjalankan Ulang

Dari folder services/ai:

powershell
pip install -r requirements.txt
py experiments\peningkatan_model_intent.py

Skrip mencari intent_test.csv otomatis di beberapa lokasi umum. Kalau lokasinya berbeda, tentukan manual:

powershell
py experiments\peningkatan_model_intent.py --test <lokasi>\intent_test.csv

Waktu jalan sekitar 2 menit.

6. Berkas Terkait
Berkas	Isi
experiments/peningkatan_model_intent.py	Skrip eksperimen (tuning + augmentasi)
experiments/hasil/baseline_cv_train.csv	Skor validasi silang model awal (LR dan NB)
experiments/hasil/hyperparameter_search_lr.csv	Seluruh 108 kombinasi parameter beserta skornya
experiments/hasil/nested_cv_tuning.csv	Perbandingan model awal vs hasil penyetelan (nested CV)
experiments/hasil/hasil_augmentasi.csv	Hasil setiap skenario augmentasi
experiments/hasil/peningkatan_model_intent.csv	Evaluasi pada data testing resmi (hanya dibuat jika intent_test.csv ditemukan)
Catatan

Angka pada dokumen ini berasal dari validasi silang pada 192 data training. Evaluasi pada 48 data testing resmi dihasilkan oleh skrip saat intent_test.csv tersedia, dan sebaiknya hanya dijalankan sekali di akhir agar data testing tidak ikut memengaruhi pemilihan konfigurasi.

**Tim Capstone A26-CS075 — Asah 2026**
