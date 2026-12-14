import re, json
from pathlib import Path
from difflib import SequenceMatcher
import numpy as np, pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

if __package__:
    from . import preprocessing as P
    from .pencarian import PencarianProduk
    from . import llm as L
    from .database import load_catalog_records, load_store_whatsapp
    from .konteks import jawab_lanjutan
else:
    import preprocessing as P
    from pencarian import PencarianProduk
    import llm as L
    from database import load_catalog_records, load_store_whatsapp
    from konteks import jawab_lanjutan

rp = lambda x: "Rp" + f"{int(x):,}".replace(",", ".")
SATUAN_USER = {"pcs": "PCS", "biji": "PCS", "buah": "PCS", "bks": "BKS", "bungkus": "BKS",
               "rcg": "RCG", "renceng": "RCG", "dus": "DUS", "pak": "PAK", "slop": "SLOP"}
KATA_ANGKA = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7, "delapan": 8, "sembilan": 9, "sepuluh": 10}
STOP_PESAN = {"sy", "gue", "gua", "aja", "saja", "nih", "deh", "sih", "dulu", "oke", "ok", "segera", "banget", "mau", "pesan", "pesen", "beli", "order", "minta", "tolong", "catat", "dong", "ya", "kak", "saya", "aku",
              "yang", "ini", "itu", "nya", "bayar", "qris", "cod", "diantar", "ambil", "toko", "checkout", "sebanyak", "unit"}


KATEGORI = {"minuman": "MNM", "rokok": "RKK", "sigaret": "RKK", "makanan": "MKN", "snack": "MKN", "jajanan": "MKN",
            "sembako": "CAM", "sabun": "DET", "deterjen": "DET"}
KATA_TANYA = {
    "berapa", "berapaan", "harga", "stok", "ada", "tersedia",
    "tidak", "apakah", "kapan", "dimana", "apa", "bagaimana",
    "kenapa", "mengapa", "gimana", "bisakah", "bisa"
}

KATA_PESAN = {
    "pesan", "order", "beli", "belikan", "catat"
}
BATAS_ATURAN_PENDEK = 0.40   # skor pencarian minimum agar kueri pendek dianggap pencarian produk
BATAS_PRODUK_DIRANGKAI = 5   # daftar produk yang lebih panjang dari ini tidak ditulis ulang LLM (lambat dan rawan terpotong)


class Chatbot:
    def __init__(self, produk, train_df, ambang_intent=0.0, llm=None, whatsapp=None):
        self.whatsapp = whatsapp
        self.llm = llm
        self.status_llm = None

        self._tok_nama = [
            P.normalisasi_teks(
                f'{p["nama_item"]} {p.get("nama_ipos", "")}',
                False
            ).split()
            for p in produk
        ]
        self.produk = produk
        self.by_kode = {p["kode_item"]: p for p in produk}
        self.cari = PencarianProduk(produk)
        self.intent_model = make_pipeline(TfidfVectorizer(ngram_range=(1, 2)), LogisticRegression(max_iter=2000))
        self.intent_model.fit(train_df["text"].map(P.normalisasi_teks), train_df["intent"])

    # ------------------------------------------------------ kontak toko ----
    def _tautan_wa(self):
        """Tautan WhatsApp toko dari database; None bila nomor belum tersedia."""
        nomor = re.sub(r"\D", "", self.whatsapp or "")
        return f"https://wa.me/{nomor}" if nomor else None

    def _jawab_keluhan(self):
        jawab = (
            "Mohon maaf atas kendala yang Anda alami. "
            "Silakan ceritakan masalahnya dan sertakan nomor pesanan jika ada."
        )
        tautan = self._tautan_wa()
        if tautan:
            jawab += (
                " Untuk tindak lanjut, Anda juga dapat menghubungi layanan "
                f"toko melalui WhatsApp: {tautan}"
            )
        return jawab

    # ------------------------------------------------------------- intent ----
    def intent(self, teks):
        p = self.intent_model.predict_proba([P.normalisasi_teks(teks)])[0]
        i = int(np.argmax(p))
        return self.intent_model.classes_[i], float(p[i])

    # ------------------------------------------------------- order parser ----
    def _cocok(self, nama_q, ambang=0.6):
        kata_q = nama_q.split()

        if not kata_q:
            return None, []

        def skor(a, b):
            kata_a = a.split()
            kata_b = b.split()

            if not kata_a or not kata_b:
                return 0

            # Cocokkan kata secara utuh atau berdasarkan kemiripan tinggi.
            cocok = sum(
                1 for t in kata_a
                if any(
                    t == u or SequenceMatcher(None, t, u).ratio() >= 0.85
                    for u in kata_b
                )
            )

            # Nilai kemiripan berdasarkan kata yang cocok.
            rasio_query = cocok / len(kata_a)
            rasio_produk = cocok / len(kata_b)

            return (
                0.7 * rasio_query
                + 0.3 * rasio_produk
            )

        hasil = []

        for p in self.produk:
            nama_utama = P.normalisasi_teks(
                p["nama_item"], False
            )
            nama_alternatif = P.normalisasi_teks(
                p.get("nama_ipos", ""), False
            )

            nilai = max(
                skor(nama_q, nama_utama),
                skor(nama_q, nama_alternatif)
                if nama_alternatif else 0
            )

            hasil.append((nilai, p))

        hasil.sort(key=lambda x: -x[0])

        s1, p1 = hasil[0]
        s2, p2 = hasil[1] if len(hasil) > 1 else (0, None)

        if s1 < ambang:
            return None, []

        # Jika ada dua produk dengan skor berdekatan,
        # minta pengguna memperjelas nama produk.
        if p2 and s2 >= s1 - 0.05 and s2 >= ambang:
            return None, [
                p1["nama_item"],
                p2["nama_item"]
            ]

        return p1, []

    @staticmethod
    def _bukan_stop(ks):
        return [k for k in ks if k not in STOP_PESAN and k not in SATUAN_USER]

    def _angka_bagian_nama(self, nama_tok, k):
        """True bila angka k adalah bagian nama produk yang sedang disebut (mis. 'nabati' + '2000')."""
        kata = self._bukan_stop(nama_tok)
        if not kata:
            return False
        for toks in self._tok_nama:
            if k not in toks:
                continue
            cocok = sum(any(t == u or SequenceMatcher(None, t, u).ratio() >= 0.8 for u in toks) for t in kata)
            if cocok == len(kata) or (cocok >= 2 and cocok / len(kata) >= 0.6):
                return True
        return False

    def _pecah_pesanan(self, tok):
        """Pecah daftar kata menjadi potongan (kata_nama, jumlah, satuan); mendukung 'indomie 2' dan '2 indomie'."""
        angka = [i for i, k in enumerate(tok) if k.isdigit()]
        angka_depan = bool(angka) and not self._bukan_stop(tok[:angka[0]])   # '5 indomie ab', 'mau 2 teh gelas'
        potongan, cur, jml, sat, i = [], [], None, None, 0
        while i < len(tok):
            k = tok[i]
            if k.isdigit() and not self._angka_bagian_nama(cur if not angka_depan else self._bukan_stop(cur), k):
                satuan = None
                if i + 1 < len(tok) and tok[i + 1] in SATUAN_USER:
                    satuan = tok[i + 1]; i += 1
                if angka_depan:   # angka di depan nama: tutup potongan sebelumnya, mulai yang baru
                    if jml is not None or self._bukan_stop(cur):
                        potongan.append((cur, jml, sat))
                    cur, jml, sat = [], int(k), satuan
                else:             # angka di belakang nama: potongan selesai di sini
                    potongan.append((cur, int(k), satuan)); cur = []
            else:
                cur.append(k)
            i += 1
        if self._bukan_stop(cur) or (angka_depan and jml is not None):
            potongan.append((cur, jml if angka_depan else None, sat if angka_depan else None))
        return potongan

    def parse_pesanan(self, teks):
        items, tak, ambigu, tak_tanpa_angka = [], [], [], []
        t = re.sub(r"(\d)(pcs|biji|buah|bks|bungkus|rcg|renceng|dus|pak|slop)\b", r"\1 \2", P.normalisasi_teks(teks))
        kata_asli = t.split()
        pecahan = lambda k: re.fullmatch(r"(se)?(belas|puluh|ratus|ribu)|lusin|kodi|gross|setengah", k) is not None
        angka_majemuk = any(pecahan(k) for k in kata_asli)
        tok = [str(KATA_ANGKA.get(k, k)) for k in kata_asli if k not in ("sama", "dan", "terus", "plus") and not pecahan(k)]
        for nama_tok, jumlah, u in self._pecah_pesanan(tok):
            nama_q = " ".join(self._bukan_stop(nama_tok))
            if not nama_q:
                continue
            p, kand = self._cocok(nama_q)
            if p and not kand:   # pencocok kedua (model pencarian) harus sepakat; jika tidak, tanya balik
                alt = self.cari.cari(nama_q, k=3)
                if alt and alt[0]["kode_item"] != p["kode_item"] and alt[0]["skor"] >= 0.3:
                    skor_p = next((h["skor"] for h in alt if h["kode_item"] == p["kode_item"]), 0.0)
                    if skor_p < alt[0]["skor"] - 1e-6:   # seri bukan ketidaksepakatan; hanya skor yang lebih rendah
                        kand = [p["nama_item"], alt[0]["nama_item"]]
                        p = None
            if p:
                nama_tok_p = P.normalisasi_teks(
                    f'{p["nama_item"]} {p.get("nama_ipos", "")}',
                    False
                ).split()
                if jumlah is not None and u is None and any(str(jumlah) in re.findall(r"\d+", k) for k in nama_tok_p):
                    jumlah = None   # angka itu bagian nama produk (mis. NABATI 2000, APEL D76), jumlah belum disebut
                if angka_majemuk:
                    jumlah = None   # 'dua belas'/'lusin' tidak bisa dibaca aturan: jangan menebak (hindari 12 terbaca 2)
                items.append({"produk": p, "jumlah": jumlah, "satuan": SATUAN_USER.get(u, p["satuan"])})
            elif kand:
                ambigu.append((nama_q, kand))
            elif jumlah is None:
                tak_tanpa_angka.append(nama_q)   # kata sisa tanpa jumlah: abaikan bila sudah ada item lain
            else:
                tak.append(nama_q)
        return items, ambigu, tak

    # ------------------------------------------------------------ jawaban ----
    # ------------------------------------------------------ format keluaran ----
    @staticmethod
    def _tier(tipe):
        return "warung" if tipe in ("warung", "owner") else "eceran"

    def _info_produk(self, h, tipe):
        """Produk -> dict terstruktur sesuai hak akses akun."""
        info = {
            "product_id": int(h["product_id"]),
            "kode_item": h["kode_item"],
            "nama_item": h["nama_item"],
            "satuan": h["satuan"],
            "harga_berlaku": int(h["harga_" + self._tier(tipe)]),
            "stok_tersedia": int(h["stok_tersedia"]),
        }

        if tipe == "owner":
            info["harga_eceran"] = int(h["harga_eceran"])
            info["harga_warung"] = int(h["harga_warung"])

        return info

    def _teks_harga(self, h, tipe):
        if tipe == "owner":
            return (
                f"eceran {rp(h['harga_eceran'])}, "
                f"warung {rp(h['harga_warung'])}"
            )

        tier = self._tier(tipe)
        return f"{rp(h['harga_' + tier])} ({tier})"


    def _daftar_kelompok_produk(self, teks, tipe=None):
        """Menampilkan semua produk dalam kelompok atau merek tertentu."""
        kata = set(self.cari._bersihkan(teks).split())

        hasil = []

        # Kelompok produk dengan merek Indomie.
        if "indomie" in kata:
            # Jika ada nama varian yang dikenal, biarkan pencarian
            # produk spesifik ditangani oleh pencarian biasa.
            varian = set()

            for p in self.produk:
                nama = P.normalisasi_teks(p["nama_item"], False).split()
                if "indomie" in nama:
                    varian.update(k for k in nama if k != "indomie")

            kata_varian = kata - {"indomie"}

            if not kata_varian.intersection(varian):
                hasil = [
                    p for p in self.produk
                    if "indomie" in P.normalisasi_teks(
                        p["nama_item"], False
                    ).split()
                ]

        # Kelompok produk minyak.
        elif "minyak" in kata:
            kata_spesifikasi = kata - {"minyak", "goreng"}

            if not kata_spesifikasi:
                hasil = [
                    p for p in self.produk
                    if "minyak" in P.normalisasi_teks(
                        p["nama_item"], False
                    ).split()
                ]

        if not hasil:
            return None

        baris = []

        for p in hasil:
            stok = (
                f"stok {p['stok_tersedia']} {p['satuan']}"
                if p["stok_tersedia"] > 0
                else "stok habis"
            )

            baris.append(
                f"- {p['nama_item']}: "
                f"{self._teks_harga(p, tipe)} per {p['satuan']} "
                f"({stok})"
            )

        teks_jawab = (
            f"Kami menemukan {len(hasil)} produk yang sesuai:\n"
            + "\n".join(baris)
        )

        return teks_jawab, [
            self._info_produk(p, tipe) for p in hasil
        ]

    # --------------------------------------------------------------- jawaban ----

    def _daftar_kategori(self, teks, tipe=None):
        """Menampilkan produk berdasarkan kategori yang ditanyakan."""
        kata = set(self.cari._bersihkan(teks).split())

        kata_tambahan = {"saja", "apa", "jenis", "macam", "aja"}
        kata = kata - kata_tambahan

        kode = {KATEGORI[k] for k in kata if k in KATEGORI}

        # Harus ada tepat satu kategori dan tidak boleh ada kata lain.
        if not kode or len(kode) != 1 or kata - KATEGORI.keys():
            return None

        kode_jenis = kode.pop()
        sama = [
            p for p in self.produk
            if p["kode_jenis"] == kode_jenis
        ]

        if not sama:
            return None

        tampil = sama[:8]
        baris = [
            f"- {p['nama_item']} ({rp(p['harga_' + self._tier(tipe)])})"
            for p in tampil
        ]

        sisa = len(sama) - len(baris)
        tambah = f"\n...dan {sisa} produk lainnya." if sisa > 0 else ""

        teks_jawab = (
            f"Kami punya {len(sama)} produk {sama[0]['kategori'].lower()}, antara lain:\n"
            + "\n".join(baris)
            + tambah
            + "\nSebutkan nama produknya untuk melihat harga lengkap dan stok."
        )

        return teks_jawab, [
            self._info_produk(p, tipe) for p in tampil
        ]

    def _jawab_produk_rag(self, teks, tipe=None):
        """Pencarian tambahan menggunakan hybrid search RAG."""

        query = P.normalisasi_teks(teks, False)

        # RAG dipakai untuk pencarian multi-produk
        # dan pencarian kategori/subkategori.
        kata_kategori = [
            "mi instan",
            "mie instan",
            "makanan",
            "minuman",
            "rokok",
            "sabun",
            "rumah tangga",
            "sembako",
            "kebutuhan pokok",
            "kopi sachet",
            "kopi botol",
            "kopi",
            "air mineral",
            "minuman rasa buah",
            "minuman jelly",
            "teh",
        ]

        perlu_rag = (
            " dan " in f" {query} "
            or any(kata in query for kata in kata_kategori)
        )

        if not perlu_rag:
            return None

        try:
            if __package__:
                from . import rag
            else:
                import rag

            hasil_rag = rag.hybrid_search(teks, n_results=20)

            if hasil_rag.empty:
                return None

            # Gunakan kembali data produk chatbot agar harga,
            # stok, dan product_id tetap konsisten.
            kode_ditemukan = hasil_rag["kode_item"].tolist()
            produk_by_kode = {
                p["kode_item"]: p for p in self.produk
            }

            hasil = [
                produk_by_kode[kode]
                for kode in kode_ditemukan
                if kode in produk_by_kode
            ]

            if not hasil:
                return None

            baris = []

            for p in hasil:
                stok = (
                    f"stok {p['stok_tersedia']} {p['satuan']}"
                    if p["stok_tersedia"] > 0
                    else "stok habis"
                )

                baris.append(
                    f"- {p['nama_item']}: "
                    f"{self._teks_harga(p, tipe)} per {p['satuan']} "
                    f"({stok})"
                )

            jawaban = (
                "Ini yang saya temukan:\n"
                + "\n".join(baris)
            )

            return jawaban, [
                self._info_produk(p, tipe) for p in hasil
            ]

        except Exception as e:
            print(f"RAG search tidak tersedia, memakai pencarian lama: {e}")
            return None

    def _jawab_produk(self, teks, tipe=None):
        """Mengembalikan (teks jawaban, daftar produk terstruktur)."""
        kategori = self._daftar_kategori(teks, tipe)
        if kategori:
            return kategori

        kelompok = self._daftar_kelompok_produk(teks, tipe)
        if kelompok:
            return kelompok

        hasil_rag = self._jawab_produk_rag(teks, tipe)
        if hasil_rag is not None:
            return hasil_rag

        hit = self.cari.cari(teks, k=3)
        lemah = False
        if hit:
            i_top = next(i for i, p in enumerate(self.produk) if p["kode_item"] == hit[0]["kode_item"])
            lemah = (hit[0]["skor"] < 0.45 and self.cari.kecocokan_kata(teks, i_top) < 1.0
                     and len(self.cari._bersihkan(teks).split()) >= 2)
        if not hit:
            return "Maaf, produk itu tidak ada di katalog Grosir Tera Bulen.", []

        if lemah:
            return "Maaf, produk yang Anda maksud belum ditemukan di katalog Grosir Tera Bulen. Coba periksa kembali nama produknya.", []
        else:
            hit = [h for h in hit if h["skor"] >= 0.8 * hit[0]["skor"]]   # tampilkan yang mendekati teratas
        baris = []
        for h in hit:
            stok = f"stok {h['stok_tersedia']} {h['satuan']}" if h["stok_tersedia"] > 0 else "stok habis"
            baris.append(f"- {h['nama_item']}: {self._teks_harga(h, tipe)} per {h['satuan']} ({stok})")
        kepala = "Produk persis tidak ditemukan. Yang paling mirip:" if lemah else "Ini yang saya temukan:"
        return kepala + "\n" + "\n".join(baris), [self._info_produk(h, tipe) for h in hit]

    def _jawab_pesanan(self, teks, tipe=None):
        items, ambigu, tak = self.parse_pesanan(teks)
        return self._rakit_pesanan(teks, items, ambigu, tak, tipe)

    def _rakit_pesanan(self, teks, items, ambigu, tak, tipe=None):
        """Mengembalikan (teks jawaban, daftar pesanan terstruktur, perlu_konfirmasi)."""
        tier = self._tier(tipe)
        out, struktur = [], []
        perlu = bool(ambigu or tak)
        if items:
            out.append(
                "Berikut produk dan jumlah yang Anda maksud:"
                if any(i["jumlah"] for i in items)
                else "Produk yang Anda maksud:"
            )
            tot_e = tot_w = 0
            for it in items:
                p, j = it["produk"], it["jumlah"]
                if j is None:
                    out.append(f"- {p['nama_item']}: berapa jumlah yang diinginkan?")
                    perlu = True
                    continue
                cukup = j <= p["stok_tersedia"]
                perlu = perlu or not cukup
                cat = "" if cukup else f"  [STOK TIDAK CUKUP, tersisa {p['stok_tersedia']}]"
                if tipe == "owner":
                    out.append(
                        f"- {p['nama_item']} x{j} {it['satuan']}: "
                        f"eceran {rp(p['harga_eceran'] * j)} / "
                        f"warung {rp(p['harga_warung'] * j)}{cat}"
                    )
                else:
                    out.append(
                        f"- {p['nama_item']} x{j} {it['satuan']}: "
                        f"{rp(p['harga_' + tier] * j)}{cat}"
                    )

                tot_e += p["harga_eceran"] * j
                tot_w += p["harga_warung"] * j
                struktur.append({
                    "product_id": int(p["product_id"]),
                    "kode_item": p["kode_item"],
                    "nama_item": p["nama_item"],
                    "jumlah": int(j),
                    "satuan": it["satuan"],
                    "harga_satuan": int(p["harga_" + tier]),
                    "subtotal": int(p["harga_" + tier] * j),
                    "stok_cukup": bool(cukup),
                })
            if tot_e:
                if tipe == "owner":
                    out.append(
                        f"Total: {rp(tot_e)} (harga eceran) atau "
                        f"{rp(tot_w)} (harga warung)"
                    )
                else:
                    total = tot_w if tier == "warung" else tot_e
                    out.append(f"Total: {rp(total)} (harga {tier})")
        for nama, kand in ambigu:
            out.append(f"Maksud \"{nama}\" yang mana? {' atau '.join(kand)}?")
        for nama in tak:
            out.append(f"Maaf, \"{nama}\" tidak ada di katalog.")
        if not out:
            saran, _ = self._jawab_produk(teks, tipe)
            petunjuk = "Untuk memesan, sebutkan nama produk dan jumlahnya, misalnya: \"pesan Indomie Goreng 20 pcs\"."
            return (petunjuk if saran.startswith("Maaf") else saran + "\n\n" + petunjuk), [], True
        return "\n".join(out), struktur, perlu

    def _calon_pesanan_llm(self, teks):
        """Mendeteksi permintaan pesanan yang perlu dibantu LLM."""
        if not self.llm or "?" in teks:
            return False

        t = P.normalisasi_teks(teks)
        kata = set(t.split())

        if kata & KATA_TANYA:
            return False

        # Jangan menganggap panduan proses checkout sebagai permintaan pesanan.
        pola_faq = (
            r"\b(cara|bagaimana|gimana|langkah|proses|"
            r"metode|upload|unggah|pembayaran|pengiriman)\b"
        )
        if re.search(pola_faq, t):
            return False

        ada_jumlah = (
            bool(re.search(r"\d", t))
            or bool(kata & (set(KATA_ANGKA) | {
                "belas", "puluh", "ratus", "lusin", "masing"
            }))
        )

        return ada_jumlah and bool(
            self.cari.cari(teks, k=1, ambang=0.2)
        )

    def _pesanan_implisit(self, teks):
        """Kalimat tanpa kata tanya yang menyebut produk + (jumlah atau kata kerja pesan) dianggap pesanan."""
        t = P.normalisasi_teks(teks)
        kata = set(t.split())
        if "?" in teks or kata & KATA_TANYA:
            return False
        items, _, _ = self.parse_pesanan(teks)
        if not items:
            return False
        return any(i["jumlah"] for i in items) or bool(kata & KATA_PESAN)



    def _jawab_info_toko(self, teks):
        """Menjawab FAQ toko berdasarkan aturan bisnis yang tersedia."""
        t = P.normalisasi_teks(teks)
        jawaban = []

        # Jam operasional
        if re.search(r"\b(jam|buka|tutup|operasional|beroperasi)\b", t):
            jawaban.append(
                "Grosir Tera Bulen buka setiap hari pukul 07.00–18.00 WIB "
                "dan libur pada hari raya."
            )

        # Alamat toko
        if re.search(r"\b(alamat|lokasi|letak|dimana|maps)\b", t):
            jawaban.append(
                "Alamat Grosir Tera Bulen: Samping Cluster, Jl. Manisi No.40, "
                "Pasir Biru, Kec. Cibiru, Kota Bandung, Jawa Barat 40615."
            )

        # Radius pengiriman
        if re.search(
            r"\b(radius|jarak|jangkauan|pengiriman|pengantaran)\b|"
            r"\b(antar|kirim).*(km|kilometer)\b|"
            r"\b(maksimal|maksimum).*(km|kilometer)\b",
            t
        ):
            jawaban.append(
                "Pengiriman tersedia untuk alamat dengan jarak maksimal "
                "5 km dari toko. Jika di luar radius tersebut, silakan "
                "pilih ambil langsung di toko."
            )

        # Ongkir dan gratis ongkir
        if re.search(
            r"\b(ongkir|ongkos kirim|biaya kirim|biaya pengiriman|"
            r"gratis ongkir|biaya antar)\b",
            t
        ):
            jawaban.append(
                "Ongkir pengiriman sebesar Rp10.000 untuk belanja di bawah "
                "Rp50.000. Jika belanja minimal Rp50.000, pengiriman gratis."
            )

        # Minimal pembelian
        if re.search(
            r"\b(minimal|minimumnya|minimum|min belanja|minimal pembelian)\b",
            t
        ):
            jawaban.append(
                "Tidak ada minimal pembelian di Grosir Tera Bulen. "
                "Namun, gratis ongkir berlaku untuk pembelian minimal Rp50.000."
            )

        # Ambil di toko
        if re.search(
            r"\b(pick.?up|ambil di toko|ambil sendiri|pengambilan di toko)\b",
            t
        ):
            jawaban.append(
                "Anda dapat memilih opsi ambil di toko saat checkout. "
                "Untuk pilihan ini tidak dikenakan ongkos kirim."
            )

        # Pembayaran
        if re.search(
            r"\b(qris|pembayaran|bayar|transfer|metode pembayaran)\b",
            t
        ) and not re.search(
            r"\b(verifikasi|diverifikasi|validasi|status pesanan|"
            r"status pembayaran|bukti pembayaran|bukti transfer)\b",
            t
        ):
            jawaban.append(
                "Pembayaran dilakukan menggunakan QRIS. Setelah checkout, "
                "silakan bayar sesuai total transaksi dan unggah bukti "
                "pembayaran pada halaman checkout."
            )

        # Verifikasi pesanan
        pola_verifikasi = re.search(
            r"\b(verifikasi|diverifikasi|validasi|status pesanan|"
            r"status pembayaran|bukti pembayaran|bukti transfer)\b",
            t
        )

        if pola_verifikasi:
            if re.search(r"\b(berapa lama|lama|kapan)\b", t):
                jawaban.append(
                    "Saat ini belum ada informasi durasi pasti untuk "
                    "verifikasi pembayaran. Bukti pembayaran akan diperiksa "
                    "oleh pemilik toko sebelum pesanan dilanjutkan."
                )
            elif re.search(r"\b(ditolak|penolakan)\b", t):
                jawaban.append(
                    "Jika bukti pembayaran ditolak, pesanan tidak dilanjutkan "
                    "ke tahap diproses. Silakan periksa keterangan dan "
                    "instruksi tindak lanjut yang diberikan pada website."
                )
            else:
                jawaban.append(
                    "Setelah Anda mengunggah bukti pembayaran QRIS, status "
                    "pesanan menjadi menunggu verifikasi. Pemilik toko akan "
                    "memeriksa bukti pembayaran tersebut. Jika diterima, "
                    "pesanan dilanjutkan ke tahap diproses."
                )

        # Panduan checkout
        if re.search(
            r"\b(checkout|keranjang|cara pesan|cara order|cara memesan|"
            r"cara membeli|cara belanja)\b",
            t
        ):
            jawaban.append(
                "Untuk melakukan pemesanan, silakan login ke website, pilih "
                "produk dari katalog, masukkan ke keranjang, lalu lanjutkan "
                "ke checkout. Pilih pengiriman atau ambil di toko, kemudian "
                "selesaikan pembayaran QRIS dan unggah bukti pembayarannya."
            )

        # Refund
        if re.search(r"\b(refund|pengembalian dana|uang kembali)\b", t):
            tautan = self._tautan_wa()
            kontak = (
                f"menghubungi layanan toko melalui WhatsApp: {tautan}. "
                if tautan else "menghubungi layanan toko. "
            )
            jawaban.append(
                "Untuk pengajuan refund atau pengembalian dana, silakan "
                + kontak
                + "Pengajuan akan diperiksa terlebih dahulu oleh pihak toko."
            )

        # Kredit atau bon
        if re.search(r"\b(kredit|bon|hutang|utang|tempo)\b", t):
            jawaban.append(
                "Saat ini Grosir Tera Bulen tidak menyediakan pembayaran "
                "secara kredit atau bon."
            )

        # Informasi kategori produk
        if re.search(
            r"\b(jual|menjual|menyediakan|produk apa|kategori|jenis produk)\b",
            t
        ):
            jawaban.append(
                "Grosir Tera Bulen menyediakan berbagai kebutuhan seperti "
                "sembako, minuman, makanan ringan, rokok, produk perawatan "
                "diri, serta kebutuhan rumah tangga."
            )

        if jawaban:
            return "\n\n".join(jawaban)

        return None


    def balas(self, teks, tipe=None, riwayat=None):
        lanjutan = jawab_lanjutan(self, teks, tipe, riwayat)
        if lanjutan:
            return lanjutan

        t = P.normalisasi_teks(teks)
        kata = set(t.split())

        # Pertanyaan harga grosir dari akun eceran tetap diarahkan
        # menggunakan nomor WhatsApp yang tersimpan di database.
        tanya_harga_warung = (
            tipe == "eceran"
            and bool(re.search(r"\b(warung|grosir)(?:nya)?\b", t))
            and bool(kata & {"harga", "berapa", "beli"})
        )

        if tanya_harga_warung:
            if self.whatsapp:
                nomor = re.sub(r"\D", "", self.whatsapp)
                jawab = (
                    "Untuk informasi harga khusus warung/grosir, "
                    "silakan hubungi toko melalui WhatsApp:\n"
                    f"+{nomor}\nhttps://wa.me/{nomor}"
                )
            else:
                jawab = (
                    "Untuk informasi harga khusus warung/grosir, "
                    "silakan hubungi toko melalui WhatsApp."
                )

            return {
                "intent": "produk",
                "keyakinan": 1.0,
                "jawaban": jawab,
                "pesanan": [],
                "produk": [],
                "perlu_konfirmasi": False,
                "sumber": "aturan",
            }

        # Sapaan dan ucapan terima kasih ditangani langsung.
        if re.search(r"\b(makasih|terima kasih|thanks|trims)\b", t):
            intent = "lainnya"
            yakin = 1.0
            jawab = "Sama-sama! Kabari saja jika perlu bantuan lagi."
            sumber = "aturan"

        elif re.search(
            r"\b(halo|hai|hallo|selamat (pagi|siang|sore|malam))\b", t
        ):
            intent = "lainnya"
            yakin = 1.0
            jawab = (
                "Halo! Ada yang bisa dibantu seputar produk atau layanan "
                "Grosir Tera Bulen?"
            )
            sumber = "aturan"

        else:
            intent, yakin = self.intent(teks)
            jawab = None
            sumber = "aturan"

            # Pertanyaan penolakan bukti pembayaran termasuk FAQ verifikasi,
            # bukan otomatis keluhan.
            pola_penolakan_bukti = re.search(
                r"\b(bukti pembayaran|bukti transfer)\b.*\b(ditolak|diterima)\b|"
                r"\b(ditolak|diterima)\b.*\b(bukti pembayaran|bukti transfer)\b",
                t
            )

            pola_keluhan = (
                r"\b(komplain|keluhan|kecewa|rusak|pecah|sobek|"
                r"kedaluwarsa|kadaluarsa|salah kirim|barang kurang|"
                r"tidak sesuai|gagal|error|bermasalah|terlambat|"
                r"belum sampai|belum diterima|ditolak|tidak bisa|"
                r"tidak dapat|nyangkut|hilang|terpotong|"
                r"saldo.*(potong|berkurang))\b"
            )

            if re.search(pola_keluhan, t) and not pola_penolakan_bukti:
                intent = "keluhan"
                yakin = 1.0
                jawab = self._jawab_keluhan()

            else:
                # Pesan dengan produk dan jumlah yang jelas tetap menjadi
                # pemesanan, bukan FAQ cara checkout.
                pesanan_jelas = (
                    self._pesanan_implisit(teks)
                    or self._calon_pesanan_llm(teks)
                )

                if pesanan_jelas:
                    intent = "pemesanan"
                    yakin = max(yakin, 0.9)

                else:
                    # FAQ toko dijawab berdasarkan aturan tetap,
                    # bukan diserahkan ke tebakan classifier.
                    info_toko = self._jawab_info_toko(teks)

                    if info_toko:
                        intent = "lainnya"
                        yakin = 1.0
                        jawab = info_toko

                    elif intent == "lainnya":
                        kata_produk = self.cari._bersihkan(teks).split()
                        hit = self.cari.cari(teks, k=1)

                        ada_kata_produk = any(
                            self.cari.kata_cocok(k, nt)
                            for k in kata_produk
                            for nt in self.cari.nama_tok
                        )

                        ada_kategori = any(
                            kata in kata_produk
                            for kata in KATEGORI
                        )

                        if (
                            (
                                0 < len(kata_produk) <= 3
                                and (
                                    (hit and hit[0]["skor"] >= BATAS_ATURAN_PENDEK)
                                    or ada_kata_produk
                                )
                            )
                            or ada_kategori
                        ):
                            intent = "produk"

            pesanan, produk, perlu = [], [], False

            if jawab is None and intent == "pemesanan":
                items, ambigu, tak = self.parse_pesanan(teks)
                jawab, pesanan, perlu = self._rakit_pesanan(
                    teks, items, ambigu, tak, tipe
                )

                ragu = (
                    not items
                    or bool(ambigu)
                    or bool(tak)
                    or any(i["jumlah"] is None for i in items)
                )

                if self.llm and ragu:
                    try:
                        tafsir = L.ekstrak_pesanan(
                            self.llm, teks, self.produk
                        )
                    except L.LLMError as error:
                        self.status_llm = error.kategori
                        tafsir = None

                    if tafsir:
                        itm = [
                            {"produk": p, "jumlah": j, "satuan": p["satuan"]}
                            for p, j in tafsir
                        ]
                        teks_tafsir, struktur, _ = self._rakit_pesanan(
                            teks, itm, [], [], tipe
                        )
                        isi = teks_tafsir.split("\n", 1)[-1]
                        jawab = (
                            "Saya memahami produk dan jumlah yang Anda maksud:\n"
                            + isi
                            + "\n\nUntuk menyelesaikan pembelian, silakan "
                            "lanjutkan melalui keranjang dan halaman Checkout "
                            "di website."
                        )
                        pesanan = struktur
                        perlu = True
                        sumber = "llm-ekstraksi"

                elif items:
                    jawab += (
                        "\n\nUntuk menyelesaikan pembelian, silakan "
                        "masukkan produk ke keranjang dan lanjutkan ke "
                        "halaman Checkout di website."
                    )

            elif jawab is None and intent == "produk":
                # Retrieval: data produk diambil dari katalog (pencarian aturan/RAG).
                jawab, produk = self._jawab_produk(teks, tipe)

                # Generation: LLM menulis ulang jawaban memakai data hasil retrieval
                # sebagai satu-satunya konteks. Bila LLM gagal atau angkanya tidak
                # cocok dengan data, rangkai_jawaban() mengembalikan None dan jawaban
                # dasar tetap dipakai.
                if self.llm and produk and len(produk) <= BATAS_PRODUK_DIRANGKAI:
                    natural = L.rangkai_jawaban(self.llm, teks, jawab)
                    if natural:
                        jawab = natural
                        sumber = "llm-rangkai"

            elif jawab is None and intent == "keluhan":
                jawab = self._jawab_keluhan()

            elif jawab is None:
                intent = "lainnya"
                jawab = (
                    "Maaf, saya hanya dapat membantu pertanyaan seputar "
                    "produk dan layanan Grosir Tera Bulen. Ada yang ingin "
                    "ditanyakan mengenai produk, harga, stok, atau layanan toko?"
                )

        # Pastikan variabel keluaran tersedia untuk semua cabang.
        if "pesanan" not in locals():
            pesanan = []
        if "produk" not in locals():
            produk = []
        if "perlu" not in locals():
            perlu = False

        return {
            "intent": intent,
            "keyakinan": round(yakin, 2),
            "jawaban": jawab,
            "pesanan": pesanan,
            "produk": produk,
            "perlu_konfirmasi": perlu,
            "sumber": sumber,
        }

BASE_DIR = Path(__file__).resolve().parent


def muat_chatbot(train_csv=BASE_DIR / "intent_train.csv", llm=None):
    """
    Memuat katalog produk dari PostgreSQL dan data intent dari CSV.
    llm=None: hanya aturan.
    llm="auto": menggunakan LLM jika API key tersedia.
    """
    data_katalog = load_catalog_records()
    whatsapp = load_store_whatsapp()
    produk, _ = P.bersihkan_katalog(data_katalog)

    if llm == "auto":
        llm = L.buat_llm_dari_env()

    train_df = pd.read_csv(train_csv)

    return Chatbot(
        produk.to_dict("records"),
        train_df,
        llm=llm,
        whatsapp=whatsapp
    )