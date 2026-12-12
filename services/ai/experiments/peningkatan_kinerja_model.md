# Eksperimen Peningkatan Kinerja Model Klasifikasi Intent

**Tim Capstone A26-CS075 — Asah 2026**

## 1. Metode Evaluasi

Dataset training yang digunakan terdiri dari 192 data, dengan 48 data untuk setiap kelas intent. Karena jumlah data relatif terbatas, hasil evaluasi dari satu pembagian data dapat berubah-ubah. Oleh karena itu, eksperimen menggunakan validasi silang agar perbandingan model lebih stabil.

Ketentuan evaluasi yang diterapkan:

- Penyetelan hyperparameter dan pemilihan teknik hanya menggunakan data training melalui validasi silang.
- Data testing tidak digunakan untuk memilih konfigurasi model.
- Validasi menggunakan **Stratified K-Fold Cross-Validation** dengan 5 lipatan dan 5 pengulangan, sehingga menghasilkan 25 fold.
- Hasil evaluasi dilaporkan dalam bentuk rata-rata dan simpangan baku.
- Augmentasi hanya diterapkan pada data training di setiap fold, sedangkan data validasi tetap menggunakan data asli.
- Model hasil tuning dievaluasi menggunakan **Nested Cross-Validation** untuk menghindari estimasi performa yang terlalu optimis akibat pemilihan hyperparameter.

Metrik utama yang digunakan adalah **F1-Score Macro**, dengan tetap memperhatikan accuracy, precision macro, dan recall macro.

## 2. Penyetelan Hyperparameter

Penyetelan hyperparameter dilakukan menggunakan `GridSearchCV` pada pipeline TF-IDF dan Logistic Regression. Sebanyak 108 kombinasi parameter diuji untuk mencari konfigurasi dengan nilai F1-Score Macro terbaik.

### 2.1 Parameter yang Diuji

| Parameter | Nilai yang Diuji |
|---|---|
| Jenis TF-IDF | `word` dan `char_wb` |
| `ngram_range` (word) | `(1,1)`, `(1,2)`, `(1,3)` |
| `ngram_range` (char_wb) | `(2,4)`, `(2,5)`, `(3,5)` |
| `sublinear_tf` | `False`, `True` |
| `min_df` | `1`, `2` (khusus word) |
| `C` | `0.1`, `1`, `3`, `10`, `30`, `100` |

### 2.2 Hasil Pencarian Hyperparameter

Konfigurasi Logistic Regression terbaik berdasarkan validasi silang adalah:

| Parameter | Konfigurasi Terbaik |
|---|---|
| Jenis TF-IDF | Word |
| `ngram_range` | `(1,1)` |
| `sublinear_tf` | `True` |
| `C` | `30` |
| F1-Score Macro | **90,55%** |

Namun, selisih dengan konfigurasi peringkat kedua dan ketiga sangat tipis. Kedua konfigurasi berbasis TF-IDF karakter (`char_wb`) menghasilkan F1-Score Macro sebesar 90,49%.

Simpangan baku antar-fold berada di kisaran 3–5%. Dengan demikian, perbedaan skor antar-konfigurasi teratas masih berada dalam rentang variasi hasil evaluasi dan belum dapat dianggap sebagai peningkatan yang nyata.

### 2.3 Hasil Tuning Multinomial Naive Bayes

Penyetelan juga dilakukan pada Multinomial Naive Bayes.

Konfigurasi terbaik yang diperoleh:

- `alpha = 0.3`
- `ngram_range = (1, 2)`
- `sublinear_tf = True`

Konfigurasi tersebut menghasilkan F1-Score Macro sebesar **81,23%**, dibandingkan 80,54% pada konfigurasi awal.

### 2.4 Evaluasi Menggunakan Nested Cross-Validation

Untuk mengetahui apakah tuning benar-benar memberikan peningkatan, dilakukan Nested Cross-Validation dengan fold evaluasi yang sama antara model awal dan model hasil tuning.

| Model | Accuracy | Precision Macro | Recall Macro | F1-Score Macro |
|---|---:|---:|---:|---:|
| LR konfigurasi awal (`ngram_range=(1,2)`, `C=1`) | 90,13% | 91,14% | 90,06% | 90,07% ± 4,04% |
| LR hasil penyetelan hyperparameter | 88,80% | 89,67% | 88,83% | 88,75% ± 4,06% |

Berdasarkan hasil tersebut, model hasil tuning justru mengalami penurunan F1-Score Macro sebesar **1,32 poin persentase** dibandingkan konfigurasi awal.

Penurunan tersebut masih berada dalam kisaran satu simpangan baku. Selain itu, konfigurasi terbaik tidak selalu terpilih secara konsisten pada setiap fold.

Dengan demikian, keunggulan 0,75 poin persentase pada validasi silang biasa (90,55% dibandingkan 89,80%) belum cukup untuk menyimpulkan bahwa tuning benar-benar meningkatkan kinerja model.

## 3. Augmentasi Data

Augmentasi data dilakukan untuk memperkaya variasi kalimat pada dataset training. Tiga teknik augmentasi teks diuji menggunakan data yang telah dinormalisasi.

### 3.1 Teknik Augmentasi

| Teknik | Cara Kerja |
|---|---|
| Random Deletion | Menghapus kata secara acak dengan peluang 12%, dengan minimal 3 kata tetap dipertahankan. |
| Random Swap | Menukar posisi dua kata secara acak. |
| Synonym Replacement | Mengganti hingga 2 kata menggunakan sinonim dari kamus domain, misalnya `pesan` ↔ `order`, `kirim` ↔ `antar`, dan `rusak` ↔ `cacat`. |

Augmentasi slang, seperti perubahan `tidak` menjadi `gak`, tidak digunakan. Hal ini karena proses normalisasi pada `preprocessing.py` akan mengembalikan kata-kata tersebut ke bentuk baku sehingga tidak menghasilkan variasi data baru.

### 3.2 Hasil Augmentasi

Pengujian dilakukan pada model Logistic Regression konfigurasi awal dan hasil tuning. Hasil berikut merupakan F1-Score Macro dari validasi silang dengan 25 fold.

Keterangan:
- **Δ F1** adalah selisih F1-Score Macro terhadap skenario tanpa augmentasi pada konfigurasi model yang sama.
- Nilai negatif menunjukkan penurunan performa.

| Konfigurasi | Skenario | Accuracy | F1 Macro | Δ F1 (pp) |
|---|---|---:|---:|---:|
| LR awal | Tanpa augmentasi | 89,88% | 89,80% | – |
| LR awal | Random deletion ×2 | 88,33% | 88,20% | -1,59 |
| LR awal | Random swap ×2 | 89,37% | 89,29% | -0,51 |
| LR awal | Synonym replacement ×2 | 88,86% | 88,72% | -1,08 |
| LR awal | Gabungan 3 teknik ×1 | 89,37% | 89,22% | -0,58 |
| LR awal | Gabungan 3 teknik ×3 | 89,26% | 89,17% | -0,63 |
| LR hasil tuning | Tanpa augmentasi | 90,61% | 90,55% | – |
| LR hasil tuning | Random deletion ×2 | 89,04% | 88,85% | -1,70 |
| LR hasil tuning | Random swap ×2 | 90,19% | 90,14% | -0,41 |
| LR hasil tuning | Synonym replacement ×2 | 90,20% | 90,14% | -0,41 |
| LR hasil tuning | Gabungan 3 teknik ×1 | 89,89% | 89,81% | -0,74 |
| LR hasil tuning | Gabungan 3 teknik ×3 | 90,30% | 90,21% | -0,34 |

### 3.3 Analisis Hasil Augmentasi

Hasil eksperimen menunjukkan bahwa seluruh skenario augmentasi menghasilkan F1-Score Macro yang sama atau lebih rendah dibandingkan skenario tanpa augmentasi, baik pada konfigurasi awal maupun hasil tuning.

Beberapa temuan penting:

1. **Random Deletion** memberikan penurunan terbesar, yaitu 1,59 poin persentase pada LR awal dan 1,70 poin persentase pada LR hasil tuning.
2. **Random Swap** dan **Synonym Replacement** menghasilkan penurunan yang relatif lebih kecil.
3. Gabungan tiga teknik sebanyak tiga kali menghasilkan penurunan terkecil pada LR hasil tuning, yaitu 0,34 poin persentase. Namun, hasilnya tetap belum melampaui model tanpa augmentasi.

Rincian setiap skenario, termasuk jumlah fold dengan hasil lebih baik, sama, atau lebih buruk, tersedia pada `hasil/hasil_augmentasi.csv`.

Hasil ini menunjukkan bahwa penambahan variasi kalimat secara otomatis tidak selalu meningkatkan kemampuan model. Penghapusan atau perubahan posisi kata dapat menghilangkan informasi penting, sedangkan penggantian sinonim belum tentu mempertahankan konteks dan label intent secara tepat.

## 4. Kesimpulan dan Keputusan Model

Berdasarkan hasil penyetelan hyperparameter dan augmentasi data, belum ditemukan teknik yang terbukti meningkatkan kinerja model secara konsisten pada dataset yang digunakan.

Beberapa kesimpulan yang diperoleh:

1. Logistic Regression konfigurasi awal tetap menghasilkan kinerja yang kompetitif dibandingkan model hasil tuning.
2. Hyperparameter tuning belum memberikan peningkatan berdasarkan evaluasi Nested Cross-Validation.
3. Seluruh skenario augmentasi yang diuji belum menghasilkan peningkatan F1-Score Macro.
4. Perbedaan hasil evaluasi masih berada dalam kisaran variasi antar-fold, sehingga peningkatan kecil pada validasi silang biasa belum dapat dianggap sebagai peningkatan yang nyata.

### 4.1 Konfigurasi yang Dipertahankan

Konfigurasi chatbot tidak diubah dan tetap menggunakan:

| Komponen | Konfigurasi |
|---|---|
| Representasi teks | TF-IDF |
| `ngram_range` | `(1, 2)` |
| Algoritma klasifikasi | Logistic Regression |
| Parameter `C` | `1` |
| Augmentasi | Tidak digunakan |

Konfigurasi awal dipertahankan karena hasil eksperimen belum menunjukkan bukti peningkatan yang konsisten dari tuning maupun augmentasi.

Selain itu, mengganti konfigurasi tanpa bukti peningkatan dapat berisiko mengubah sebaran probabilitas (`predict_proba`) yang digunakan dalam proses chatbot.

### 4.2 Dugaan Penyebab Hasil Eksperimen

Beberapa kemungkinan penyebab hasil eksperimen ini, yang masih berupa dugaan dan belum diuji secara langsung:

- Dataset sintetis dibuat dari pola kalimat yang relatif seragam sehingga model awal mungkin sudah mencapai batas kemampuan yang dapat dipelajari dari data tersebut.
- Augmentasi hanya menghasilkan variasi dari kalimat yang sama dan belum tentu mencerminkan keragaman bahasa pelanggan sebenarnya.
- Kalimat yang digunakan relatif pendek, dengan rata-rata sekitar 9 kata. Penghapusan atau pertukaran kata dapat menghilangkan kata kunci pembeda seperti `pesan`, `harga`, atau `rusak`.

### 4.3 Rekomendasi Pengembangan Selanjutnya

Langkah lanjutan yang dinilai lebih menjanjikan adalah menambah data percakapan nyata dari pelanggan melalui WhatsApp atau website.

Data nyata diharapkan dapat memberikan variasi bahasa yang lebih beragam dibandingkan penambahan variasi sintetis dari kalimat yang sama.

## 5. Cara Menjalankan Ulang Eksperimen

Jalankan perintah berikut dari folder `services/ai`.

**1. Instal dependensi**

```powershell
pip install -r requirements.txt
```

**2. Jalankan eksperimen**

```powershell
py experiments\peningkatan_model_intent.py
```

Skrip akan mencari file `intent_test.csv` secara otomatis di beberapa lokasi umum.

Jika lokasi file berbeda, tentukan lokasi dataset secara manual:

```powershell
py experiments\peningkatan_model_intent.py --test "lokasi\intent_test.csv"
```

Waktu eksekusi eksperimen diperkirakan sekitar 2 menit.

## 6. Berkas Terkait

| Berkas | Keterangan |
|---|---|
| `peningkatan_model_intent.py` | Script utama untuk eksperimen tuning hyperparameter dan augmentasi data. |
| `hasil/baseline_cv_train.csv` | Skor validasi silang model awal Logistic Regression dan Multinomial Naive Bayes. |
| `hasil/hyperparameter_search_lr.csv` | Hasil pencarian 108 kombinasi hyperparameter Logistic Regression. |
| `hasil/nested_cv_tuning.csv` | Perbandingan model awal dan model hasil tuning menggunakan Nested Cross-Validation. |
| `hasil/hasil_augmentasi.csv` | Hasil setiap skenario augmentasi, termasuk jumlah fold yang lebih baik, sama, atau lebih buruk. |
| `hasil/peningkatan_model_intent.csv` | Evaluasi pada data testing resmi. File ini hanya dibuat jika `intent_test.csv` ditemukan. |

**Catatan evaluasi:** Angka yang dibahas dalam dokumentasi ini berasal dari validasi silang pada 192 data training. Evaluasi pada 48 data testing resmi dihasilkan oleh script ketika `intent_test.csv` tersedia. Data testing sebaiknya hanya digunakan sekali pada tahap akhir dan tidak digunakan untuk memilih konfigurasi model.
