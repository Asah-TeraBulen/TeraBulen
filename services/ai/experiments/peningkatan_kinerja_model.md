
# Eksperimen Peningkatan Kinerja Model Klasifikasi Intent

## 1. Pendahuluan

Eksperimen ini merupakan bagian dari pengembangan chatbot layanan pelanggan Grosir Tera Bulen. Tujuannya adalah mengevaluasi beberapa teknik yang dapat diterapkan untuk meningkatkan kinerja model klasifikasi intent, yaitu model yang bertugas mengenali maksud atau kategori pesan pengguna.

Model klasifikasi intent digunakan agar chatbot dapat memahami jenis permintaan pengguna, seperti pertanyaan produk, pemesanan, keluhan, dan kebutuhan lainnya. Oleh karena itu, kinerja model perlu dievaluasi agar chatbot dapat mengidentifikasi maksud pesan dengan baik.

Pada eksperimen ini diterapkan dua pendekatan utama, yaitu:

1. Hyperparameter tuning untuk mencari konfigurasi model yang lebih optimal.
2. Augmentasi data untuk menambah variasi kalimat pada data pelatihan.

Pengaruh setiap pendekatan dievaluasi menggunakan metrik klasifikasi dan dibandingkan dengan model baseline.

## 2. Model dan Metode Evaluasi

### 2.1 Model yang Digunakan

Eksperimen menggunakan dua algoritma klasifikasi dengan representasi teks TF-IDF:

- **Logistic Regression:** model klasifikasi yang digunakan sebagai salah satu pendekatan utama dalam eksperimen.
- **Multinomial Naive Bayes:** model pembanding untuk mengevaluasi kinerja algoritma klasifikasi lainnya.

Pada konfigurasi baseline Logistic Regression, digunakan TF-IDF dengan word n-gram `(1, 2)` dan nilai `C = 1`.

### 2.2 Metrik Evaluasi

Kinerja model diukur menggunakan empat metrik:

| Metrik | Penjelasan |
|---|---|
| Accuracy | Mengukur proporsi seluruh prediksi yang benar. |
| Precision Macro | Mengukur ketepatan prediksi setiap kelas, kemudian menghitung rata-ratanya tanpa membedakan jumlah data setiap kelas. |
| Recall Macro | Mengukur kemampuan model mengenali data dari setiap kelas, kemudian menghitung rata-ratanya. |
| F1-score Macro | Mengukur keseimbangan precision dan recall dari seluruh kelas dengan rata-rata macro. |

F1-score Macro menjadi salah satu metrik utama dalam evaluasi karena memberikan bobot yang sama kepada setiap kelas intent.

## 3. Teknik Peningkatan Kinerja Model

### 3.1 Hyperparameter Tuning

Hyperparameter tuning dilakukan untuk mencari kombinasi parameter yang menghasilkan kinerja model lebih baik.

Pencarian konfigurasi dilakukan menggunakan `GridSearchCV` dengan penilaian utama F1-score Macro.

Pada Logistic Regression, parameter yang diuji meliputi:

- Jenis analyzer TF-IDF, yaitu `word` dan `char_wb`.
- Rentang n-gram.
- Penggunaan `sublinear_tf`.
- Nilai `min_df`.
- Nilai parameter regularisasi `C`.

Rentang nilai `C` yang diuji adalah `0.1`, `1`, `3`, `10`, `30`, dan `100`.

Pada Multinomial Naive Bayes, pencarian dilakukan terhadap:

- Rentang n-gram.
- Penggunaan `sublinear_tf`.
- Nilai parameter smoothing `alpha`.

Nilai `alpha` yang diuji adalah `0.01`, `0.03`, `0.1`, `0.3`, dan `1`.

Tujuan proses ini adalah menemukan konfigurasi yang sesuai dengan karakteristik dataset, bukan sekadar menggunakan parameter bawaan model.

### 3.2 Nested Cross-Validation

Selain pencarian hyperparameter, dilakukan Nested Cross-Validation untuk mengevaluasi hasil tuning dengan pemisahan proses pemilihan parameter dan evaluasi model.

Pengaturan evaluasi yang digunakan:

- Outer cross-validation: 5 fold dengan 2 pengulangan.
- Inner cross-validation: 5 fold untuk pencarian hyperparameter.
- Model pembanding: Logistic Regression baseline dan Logistic Regression hasil tuning.

Pada setiap outer fold, proses pencarian hyperparameter dilakukan hanya menggunakan data training pada fold tersebut. Selanjutnya, konfigurasi terbaik dievaluasi menggunakan data validasi outer fold.

Pendekatan ini digunakan agar evaluasi model hasil tuning tidak hanya bergantung pada data yang digunakan untuk memilih hyperparameter.

### 3.3 Augmentasi Data

Augmentasi data dilakukan untuk memperkaya variasi kalimat pada data training sehingga model diharapkan dapat mengenali lebih banyak variasi cara pengguna menyampaikan maksudnya.

Teknik augmentasi yang diterapkan meliputi:

**1. Random Deletion**

Menghapus sebagian kata secara acak dari kalimat. Teknik ini bertujuan menguji apakah model tetap dapat mengenali intent meskipun beberapa kata tidak tersedia.

**2. Random Swap**

Menukar posisi dua kata secara acak untuk menghasilkan variasi susunan kalimat.

**3. Synonym Replacement**

Mengganti kata tertentu menggunakan daftar sinonim yang telah disiapkan, misalnya variasi kata yang berkaitan dengan pemesanan, harga, ketersediaan, dan keluhan.

**4. Gabungan Teknik Augmentasi**

Menggabungkan random deletion, random swap, dan synonym replacement dalam beberapa skenario jumlah augmentasi.

Setiap teknik diuji pada beberapa variasi jumlah data hasil augmentasi, yaitu dua kali penggandaan untuk teknik individual serta satu dan tiga kali penggandaan untuk kombinasi teknik.

Augmentasi diterapkan hanya pada data training di setiap fold. Data validasi tidak ikut diubah agar evaluasi tetap menggunakan data yang tidak mengalami augmentasi.

## 4. Hasil dan Analisis Eksperimen

### 4.1 Hasil Perbandingan Model Baseline

Evaluasi awal dilakukan untuk mengetahui kinerja Logistic Regression dan Multinomial Naive Bayes sebelum menerapkan teknik peningkatan model.

Hasil Repeated Stratified K-Fold Cross-Validation dengan 5 fold dan 5 pengulangan:

| Model | Accuracy | Precision Macro | Recall Macro | F1 Macro |
|---|---:|---:|---:|---:|
| Logistic Regression | 89,88% | 90,91% | 89,94% | 89,80% |
| Multinomial Naive Bayes | 81,25% | 84,20% | 81,31% | 80,54% |

Berdasarkan hasil tersebut, Logistic Regression menghasilkan nilai yang lebih baik pada seluruh metrik dibandingkan Multinomial Naive Bayes.

Oleh karena itu, Logistic Regression digunakan sebagai fokus utama pada eksperimen peningkatan kinerja berikutnya.

### 4.2 Hasil Hyperparameter Tuning

Hasil pencarian hyperparameter dicatat pada `hasil/hyperparameter_search_lr.csv`.

Untuk mengevaluasi pengaruh tuning secara lebih terukur, dilakukan Nested Cross-Validation. Hasil perbandingan Logistic Regression baseline dan hasil tuning adalah sebagai berikut:

| Model | Accuracy | Precision Macro | Recall Macro | F1 Macro |
|---|---:|---:|---:|---:|
| Logistic Regression awal | 90,13% | 91,14% | 90,06% | 90,07% |
| Logistic Regression hasil tuning | 88,80% | 89,67% | 88,83% | 88,75% |

Hasil menunjukkan bahwa Logistic Regression hasil tuning belum memberikan peningkatan dibandingkan model baseline.

Nilai F1-score Macro mengalami penurunan dari 90,07% menjadi 88,75%, atau sekitar 1,32 poin persentase.

Hal ini menunjukkan bahwa konfigurasi hyperparameter yang diperoleh dari proses pencarian belum tentu menghasilkan kinerja yang lebih baik pada data evaluasi yang berbeda.

Dengan demikian, tuning tetap menjadi proses yang bermanfaat untuk mengeksplorasi konfigurasi model, tetapi hasilnya perlu dievaluasi sebelum dipilih sebagai konfigurasi akhir.

### 4.3 Hasil Augmentasi Data

Eksperimen augmentasi membandingkan model tanpa augmentasi dengan berbagai skenario augmentasi.

Hasil evaluasi berdasarkan F1-score Macro:

| Model | Skenario | F1 Macro | Perubahan F1 |
|---|---|---:|---:|
| LR awal | Tanpa augmentasi | 89,80% | - |
| LR awal | Random deletion x2 | 88,20% | -1,59 pp |
| LR awal | Random swap x2 | 89,29% | -0,51 pp |
| LR awal | Synonym replacement x2 | 88,72% | -1,08 pp |
| LR awal | Gabungan 3 teknik x1 | 89,22% | -0,58 pp |
| LR awal | Gabungan 3 teknik x3 | 89,17% | -0,63 pp |
| LR tuning | Tanpa augmentasi | 90,55% | - |
| LR tuning | Random deletion x2 | 88,85% | -1,70 pp |
| LR tuning | Random swap x2 | 90,14% | -0,41 pp |
| LR tuning | Synonym replacement x2 | 90,14% | -0,41 pp |
| LR tuning | Gabungan 3 teknik x1 | 89,81% | -0,74 pp |
| LR tuning | Gabungan 3 teknik x3 | 90,21% | -0,34 pp |

Keterangan: pp merupakan poin persentase. Perubahan F1 dihitung terhadap skenario tanpa augmentasi pada kelompok model yang sama.

Berdasarkan hasil tersebut, seluruh skenario augmentasi menghasilkan F1-score lebih rendah dibandingkan skenario tanpa augmentasi.

Pada model Logistic Regression awal, random deletion menghasilkan penurunan terbesar, yaitu sekitar 1,59 poin persentase.

Sementara itu, pada kelompok Logistic Regression hasil tuning, kombinasi tiga teknik augmentasi sebanyak tiga kali menghasilkan penurunan paling kecil, yaitu sekitar 0,34 poin persentase. Namun, hasil tersebut tetap belum melampaui skenario tanpa augmentasi.

Hasil ini menunjukkan bahwa penambahan variasi kalimat secara otomatis tidak selalu meningkatkan kemampuan model. Penghapusan kata dapat menghilangkan informasi penting, sedangkan penggantian sinonim atau perubahan susunan kata belum tentu mempertahankan makna dan label intent secara tepat.

**Catatan interpretasi:** hasil perbandingan skenario augmentasi menggunakan evaluasi cross-validation yang berbeda dari Nested Cross-Validation. Nilai antarprosedur tersebut tidak boleh dibandingkan secara langsung sebagai satu rangkaian hasil evaluasi.

## 5. Kesimpulan

Berdasarkan seluruh eksperimen yang dilakukan, diperoleh beberapa kesimpulan:

1. Logistic Regression memiliki kinerja baseline lebih baik dibandingkan Multinomial Naive Bayes pada dataset yang digunakan.
2. Hyperparameter tuning belum meningkatkan kinerja Logistic Regression berdasarkan hasil Nested Cross-Validation. Nilai F1-score Macro justru mengalami penurunan sekitar 1,32 poin persentase.
3. Seluruh skenario augmentasi yang diuji belum menghasilkan peningkatan F1-score dibandingkan skenario tanpa augmentasi.
4. Teknik augmentasi perlu disesuaikan dengan karakteristik data dan konteks kalimat agar tidak menghilangkan informasi penting atau mengubah maksud intent.

Hasil eksperimen ini menunjukkan bahwa penerapan teknik peningkatan model perlu didasarkan pada hasil evaluasi, bukan hanya asumsi bahwa penambahan data atau perubahan parameter pasti meningkatkan kinerja.

Logistic Regression baseline masih menjadi pembanding yang kuat berdasarkan hasil evaluasi yang tersedia. Hasil tuning dan augmentasi dapat digunakan sebagai bahan pertimbangan untuk pengembangan model berikutnya.

## 6. Struktur File Eksperimen

Eksperimen peningkatan model dikerjakan menggunakan script `peningkatan_model_intent.py`.

File hasil evaluasi disimpan pada folder `hasil/` dengan rincian berikut:

| File | Keterangan |
|---|---|
| `baseline_cv_train.csv` | Hasil evaluasi model baseline menggunakan cross-validation. |
| `hyperparameter_search_lr.csv` | Hasil pencarian hyperparameter Logistic Regression. |
| `nested_cv_tuning.csv` | Hasil evaluasi perbandingan baseline dan model tuning menggunakan Nested Cross-Validation. |
| `hasil_augmentasi.csv` | Hasil perbandingan berbagai skenario augmentasi data. |

## 7. Menjalankan Eksperimen

Untuk menjalankan eksperimen, buka terminal pada folder `services/ai`, kemudian jalankan:

```bash
python experiments/peningkatan_model_intent.py
```

Pastikan seluruh dependensi yang dibutuhkan sudah terpasang dan dataset tersedia sesuai lokasi yang dicari oleh script.

Hasil eksperimen akan disimpan pada folder `experiments/hasil/`.

**Catatan:** dokumentasi ini membahas hasil evaluasi cross-validation yang tersedia. Evaluasi tambahan menggunakan data test terpisah perlu dilakukan apabila dataset test tersedia.
