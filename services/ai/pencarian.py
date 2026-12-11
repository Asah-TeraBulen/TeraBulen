import re
from difflib import SequenceMatcher
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
if __package__:
    from . import preprocessing as P
else:
    import preprocessing as P

# Kata pertanyaan/umum yang tidak menunjukkan produk apa pun (hanya untuk pencarian produk)
STOP_CARI = {
    "harga", "stok", "berapa", "berapaan", "ada", "tersedia", "tidak", "masih", "bisa", "beli", "mau", "pesan",
    "order", "jual", "dijual", "satuan", "grosir", "eceran", "warung", "toko", "ini", "di", "yang", "apakah",
    "kalau", "ambil", "buat", "untuk", "dong", "ya", "kan", "sama", "atau", "dan", "saya", "tolong", "cek",
    "membeli", "memesan", "hari", "sekarang", "banyak", "per", "sebungkus", "satuannya", "harganya", "stoknya", "aman", "sedia",
}

def kerangka(teks):
    """Kerangka konsonan tiap kata (>= 4 huruf): 'minyak' -> 'mnyk'. Untuk singkatan gaya chat tanpa vokal."""
    out = []
    for w in teks.split():
        if len(w) >= 4 and w.isalpha():
            w = w[0] + "".join(ch for ch in w[1:] if ch not in "aiueo")
        out.append(w)
    return " ".join(out)


class PencarianProduk:
    def __init__(self, produk, ambang=0.30):
        self.produk, self.ambang = produk, ambang
        self.vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4))
        self.X = self.vec.fit_transform([P.teks_dokumen(p) for p in produk])
        self.nama_tok = [
            set(
                re.findall(
                    r"[a-z]{2,}",
                    P.normalisasi_teks(
                        f'{p["nama_item"]} {p.get("nama_ipos", "")}',
                        False
                    )
                )
            )
            for p in produk
        ]

    @staticmethod
    def kata_cocok(t, nama_tok):
        """Kata kueri cocok dengan salah satu kata nama produk (persis, atau mirip untuk kata >= 4 huruf)."""
        if t in nama_tok:
            return True
        if len(t) >= 3 and any(len(u) >= 4 and (t == kerangka(u) or kerangka(t) == kerangka(u)) for u in nama_tok):
            return True   # tanpa vokal / sebagian vokal hilang: 'mnyk', 'magnm' -> minyak, magnum
        return len(t) >= 4 and any(len(u) >= 4 and SequenceMatcher(None, t, u).ratio() >= 0.75 for u in nama_tok)

    def _bersihkan(self, q):
        return " ".join(t for t in P.normalisasi_teks(q).split() if t not in STOP_CARI)

    def skor(self, q):
        q = self._bersihkan(q)
        if not q:
            return np.zeros(len(self.produk))
        s = cosine_similarity(self.vec.transform([q]), self.X)[0]
        qt = re.findall(r"[a-z]{2,}", q)
        if qt:   # bonus bila kata kueri persis ada di nama produk
            cov = np.array([sum(self.kata_cocok(t, nt) for t in qt) / len(qt) for nt in self.nama_tok])
            s = np.maximum(s, 0.5 * cov)
        return s

    def cari(self, q, k=3, ambang=None):
        s = self.skor(q)
        batas = self.ambang if ambang is None else ambang
        return [{**self.produk[i], "skor": round(float(s[i]), 3)} for i in np.argsort(-s)[:k] if s[i] >= batas]

    def kecocokan_kata(self, q, i):
        """Porsi kata kueri yang persis ada di nama produk ke-i (1.0 = semua kata cocok)."""
        qt = re.findall(r"[a-z]{2,}", self._bersihkan(q))
        return sum(t in self.nama_tok[i] for t in qt) / len(qt) if qt else 0.0   # persis, bukan fuzzy
