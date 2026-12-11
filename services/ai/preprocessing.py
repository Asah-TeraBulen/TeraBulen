"""
Preprocessing - Chatbot Grosir Tera Bulen (Tim A26-CS075)

Dipakai bersama oleh:
  - 02_model_pencarian_produk.ipynb  (normalisasi kueri + teks katalog)
  - 03_intent_classification.ipynb   (pembersihan teks intent)
  - API FastAPI saat chatbot berjalan (fungsi yang SAMA, agar tidak ada selisih
    antara preprocessing saat pelatihan dan saat inferensi)
"""
import re
import pandas as pd

#  kamus
SLANG = {
    "gak": "tidak", "ga": "tidak", "nggak": "tidak", "ngga": "tidak", "engga": "tidak", "enggak": "tidak",
    "yg": "yang", "dgn": "dengan", "dg": "dengan", "sm": "sama", "brp": "berapa", "brapa": "berapa",
    "udh": "sudah", "udah": "sudah", "sdh": "sudah", "blm": "belum", "tlg": "tolong", "bgt": "banget",
    "krn": "karena", "gmn": "bagaimana", "gimana": "bagaimana", "bs": "bisa", "jg": "juga", "kalo": "kalau",
    "ready": "tersedia", "stock": "stok", "hrg": "harga",
    "ingin": "mau", "pengen": "mau", "pingin": "mau", "mo": "mau", "membeli": "beli",
    "memesan": "pesan", "pesen": "pesan", "mesen": "pesan", "nanya": "tanya", "bertanya": "tanya",
    "mnyk": "minyak", "mnyak": "minyak", "mnyek": "minyak",
}
# Kata sapaan: muncul di semua intent sehingga tidak membawa informasi.
SAPAAN = {"min", "admin", "kak", "kakak", "bang", "mas", "mbak", "gan", "sis"}

#  normalisasi
def normalisasi_teks(teks, hapus_sapaan=True):
    """huruf kecil -> buang tanda baca/emoji -> rapikan huruf berulang -> slang -> sapaan."""
    t = str(teks).lower()
    t = re.sub(r"[^a-z0-9\s]", " ", t)             
    t = re.sub(r"([a-z])\1{2,}", r"\1", t)         
    kata = [SLANG.get(k, k) for k in t.split()]
    if hapus_sapaan:
        kata = [k for k in kata if k not in SAPAAN]
    return " ".join(kata)

def siapkan_masker_produk(daftar_nama):
    """Regex untuk mengganti nama produk dengan token 'produk_x' (nama terpanjang dulu)."""
    pola = sorted({normalisasi_teks(n, hapus_sapaan=False) for n in daftar_nama}, key=len, reverse=True)
    return re.compile(r"\b(?:" + "|".join(re.escape(p) for p in pola if p) + r")\b")

def preprocess_intent(teks, masker_produk=None, ganti_angka=False):
    """Pipeline untuk klasifikasi intent."""
    t = normalisasi_teks(teks)
    if masker_produk is not None:
        t = masker_produk.sub(" produk_x ", t)
    if ganti_angka:
        t = re.sub(r"\b\d+\b", " angka ", t)
    return re.sub(r"\s+", " ", t).strip()

#  data intent
LABEL_INTENT = ["keluhan", "lainnya", "pemesanan", "produk"]

def validasi_data_intent(train, test):
    """Cek kualitas data intent; mengembalikan dict temuan dan error jika fatal."""
    temuan = {}
    for nama, d in (("train", train), ("test", test)):
        assert {"text", "intent"} <= set(d.columns), f"{nama}: kolom text/intent tidak ada"
        temuan[f"{nama}_baris"] = len(d)
        temuan[f"{nama}_kosong"] = int(d["text"].isna().sum() + (d["text"].astype(str).str.strip() == "").sum())
        temuan[f"{nama}_label_tak_dikenal"] = sorted(set(d["intent"]) - set(LABEL_INTENT))
    norm = lambda s: s.map(lambda x: normalisasi_teks(x, hapus_sapaan=False))
    temuan["bocor_train_ke_test"] = int(norm(test["text"]).isin(set(norm(train["text"]))).sum())
    temuan["duplikat_train"] = int(norm(train["text"]).duplicated().sum())
    return temuan

# katalog
SINONIM_KATEGORI = {
    "MKN": "makanan mie instan snack jajanan",
    "MNM": "minuman kopi teh air sachet",
    "CAM": "sembako kebutuhan pokok bahan masak",
    "RKK": "rokok sigaret",
    "DET": "sabun deterjen kebutuhan rumah tangga",
}
SATUAN_LUAS = {"PCS": "pcs biji buah", "BKS": "bks bungkus", "RCG": "rcg renceng"}


def bersihkan_katalog(produk):
    """Validasi + pembersihan katalog dari PostgreSQL maupun JSON lama."""
    d = pd.DataFrame(produk).copy()
    temuan = []

    kolom_wajib = (
        "kode_item", "nama_item", "kode_jenis",
        "kategori", "satuan", "harga_eceran",
        "harga_warung", "stok_tersedia"
    )

    for k in kolom_wajib:
        if k not in d.columns:
            raise ValueError(f"Kolom katalog tidak ditemukan: {k}")

    # Nama alternatif bersifat opsional.
    if "nama_ipos" not in d.columns:
        d["nama_ipos"] = ""

    for k in ("kode_item", "nama_item", "kode_jenis", "kategori", "satuan"):
        d[k] = d[k].fillna("").astype(str).str.strip()

    d["nama_ipos"] = d["nama_ipos"].fillna("").astype(str).str.strip()

    d["kode_item"] = d["kode_item"].str.upper()
    d["nama_item"] = d["nama_item"].str.upper()
    d["nama_ipos"] = d["nama_ipos"].str.upper()
    d["kode_jenis"] = d["kode_jenis"].str.upper()
    d["satuan"] = d["satuan"].str.upper()

    n = d["kode_item"].duplicated().sum()
    if n:
        temuan.append(f"{n} kode_item duplikat dibuang")
        d = d.drop_duplicates("kode_item")

    for k in ("harga_eceran", "harga_warung", "stok_tersedia"):
        d[k] = pd.to_numeric(d[k], errors="coerce")

    salah = (
        d[["kode_item", "nama_item", "kode_jenis", "kategori", "satuan"]].eq("").any(axis=1)
        | (d[["harga_eceran", "harga_warung"]] <= 0).any(axis=1)
        | (d["stok_tersedia"] < 0)
        | d[["harga_eceran", "harga_warung", "stok_tersedia"]].isna().any(axis=1)
    )

    if salah.any():
        temuan.append(f"{int(salah.sum())} baris bernilai tidak valid dibuang")
        d = d.loc[~salah]

    lebih = (d["harga_warung"] > d["harga_eceran"]).sum()
    if lebih:
        temuan.append(
            f"{lebih} produk harga_warung > harga_eceran (periksa ke pemilik)"
        )

    return d.reset_index(drop=True), temuan


def teks_dokumen(p):
    """
    Teks produk untuk pencarian.
    Nama utama, nama alternatif, kategori, sinonim kategori, dan satuan
    digunakan sebagai informasi pencarian.
    Harga dan stok tidak dimasukkan karena nilainya dapat berubah.
    """
    nama = normalisasi_teks(
        p.get("nama_item", ""),
        hapus_sapaan=False
    )

    nama_alternatif = normalisasi_teks(
        p.get("nama_ipos", ""),
        hapus_sapaan=False
    )

    kategori = normalisasi_teks(
        p.get("kategori", ""),
        hapus_sapaan=False
    )

    kode_jenis = str(p.get("kode_jenis", "")).upper()
    satuan = str(p.get("satuan", "")).upper()

    sinonim = SINONIM_KATEGORI.get(kode_jenis, "")
    satuan_luas = SATUAN_LUAS.get(satuan, satuan.lower())

    bagian = [nama, nama_alternatif, kategori, sinonim, satuan_luas]

    return " ".join(b for b in bagian if b).strip()