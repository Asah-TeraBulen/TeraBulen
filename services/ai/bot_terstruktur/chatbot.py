"""Chatbot Grosir Tera Bulen: menyambungkan preprocessing -> intent -> pencarian produk -> order parser."""
import re, json
from pathlib import Path
from difflib import SequenceMatcher
import numpy as np, pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

from . import preprocessing as P
from .pencarian import PencarianProduk
from . import llm as L

rp = lambda x: "Rp" + f"{int(x):,}".replace(",", ".")
SATUAN_USER = {"pcs": "PCS", "biji": "PCS", "buah": "PCS", "bks": "BKS", "bungkus": "BKS",
               "rcg": "RCG", "renceng": "RCG", "dus": "DUS", "pak": "PAK", "slop": "SLOP"}
KATA_ANGKA = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7, "delapan": 8, "sembilan": 9, "sepuluh": 10}
STOP_PESAN = {"sy", "gue", "gua", "aja", "saja", "nih", "deh", "sih", "dulu", "oke", "ok", "segera", "banget", "mau", "pesan", "pesen", "beli", "order", "minta", "tolong", "catat", "dong", "ya", "kak", "saya", "aku",
              "yang", "ini", "itu", "nya", "bayar", "qris", "cod", "diantar", "ambil", "toko", "checkout", "sebanyak", "unit"}


KATEGORI = {"minuman": "MNM", "rokok": "RKK", "sigaret": "RKK", "makanan": "MKN", "snack": "MKN", "jajanan": "MKN",
            "sembako": "CAM", "sabun": "DET", "deterjen": "DET"}
KATA_TANYA = {"berapa", "berapaan", "harga", "stok", "ada", "tersedia", "tidak", "apakah", "kapan", "dimana", "apa", "bagaimana", "kenapa", "mengapa"}
KATA_PESAN = {"pesan", "order", "beli", "catat", "mau", "checkout"}
BATAS_ATURAN_PENDEK = 0.40   # skor pencarian minimum agar kueri pendek dianggap pencarian produk


class Chatbot:
    def __init__(self, produk, train_df, ambang_intent=0.0, llm=None):
        self.llm = llm   # LLMClient (llm.py) atau None = hanya aturan
        self._tok_nama = [P.normalisasi_teks(p["nama_item"], False).split() for p in produk]
        self.produk = produk
        self.by_kode = {p["kode_item"]: p for p in produk}
        self.cari = PencarianProduk(produk)
        self.intent_model = make_pipeline(TfidfVectorizer(ngram_range=(1, 2)), LogisticRegression(max_iter=2000))
        self.intent_model.fit(train_df["text"].map(P.normalisasi_teks), train_df["intent"])

    # ------------------------------------------------------------- intent ----
    def intent(self, teks):
        p = self.intent_model.predict_proba([P.normalisasi_teks(teks)])[0]
        i = int(np.argmax(p))
        return self.intent_model.classes_[i], float(p[i])

    # ------------------------------------------------------- order parser ----
    def _cocok(self, nama_q, ambang=0.6):
        def skor(a, b):
            qa, qb = a.split(), b.split()
            seq = SequenceMatcher(None, a, b).ratio()
            cocok = sum(1 for t in qa if any(SequenceMatcher(None, t, u).ratio() >= 0.8 for u in qb))
            return max(seq, cocok / len(qa) * (0.6 + 0.4 * cocok / max(len(qb), 1)))
        r = sorted(((skor(nama_q, P.normalisasi_teks(p["nama_item"], False)), p) for p in self.produk), key=lambda x: -x[0])
        (s1, p1), (s2, p2) = r[0], r[1]
        if s1 < ambang: return None, []
        if s2 >= s1 - 0.05 and s2 >= ambang and s1 < 0.99: return None, [p1["nama_item"], p2["nama_item"]]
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
                nama_tok_p = P.normalisasi_teks(p["nama_item"], False).split()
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
        return "warung" if tipe == "warung" else "eceran"

    def _info_produk(self, h, tipe):
        """Produk -> dict terstruktur untuk API (harga_berlaku mengikuti jenis pembeli)."""
        return {"kode_item": h["kode_item"], "nama_item": h["nama_item"], "satuan": h["satuan"],
                "harga_eceran": int(h["harga_eceran"]), "harga_warung": int(h["harga_warung"]),
                "harga_berlaku": int(h["harga_" + self._tier(tipe)]), "stok_tersedia": int(h["stok_tersedia"])}

    def _teks_harga(self, h, tipe):
        if tipe in ("eceran", "warung"):
            return f"{rp(h['harga_' + tipe])} ({tipe})"
        return f"eceran {rp(h['harga_eceran'])}, warung {rp(h['harga_warung'])}"

    # --------------------------------------------------------------- jawaban ----
    def _daftar_kategori(self, teks, tipe=None):
        """Jika kueri hanya berisi kata kategori (mis. 'minuman'), tampilkan daftar produk kategori itu."""
        kata = self.cari._bersihkan(teks).split()
        kode = {KATEGORI.get(k) for k in kata}
        if not kata or None in kode or len(kode) != 1:
            return None
        kode_jenis = kode.pop()
        sama = [p for p in self.produk if p["kode_jenis"] == kode_jenis]
        if not sama:
            return None
        tampil = sama[:8]
        baris = [f"- {p['nama_item']} ({rp(p['harga_' + self._tier(tipe)])})" for p in tampil]
        sisa = len(sama) - len(baris)
        tambah = f"\n...dan {sisa} produk lainnya." if sisa > 0 else ""
        teks_jawab = (f"Kami punya {len(sama)} produk {sama[0]['kategori'].lower()}, antara lain:\n" + "\n".join(baris) + tambah +
                      "\nSebutkan nama produknya untuk melihat harga lengkap dan stok.")
        return teks_jawab, [self._info_produk(p, tipe) for p in tampil]

    def _jawab_produk(self, teks, tipe=None):
        """Mengembalikan (teks jawaban, daftar produk terstruktur)."""
        kategori = self._daftar_kategori(teks, tipe)
        if kategori:
            return kategori
        hit = self.cari.cari(teks, k=3)
        lemah = False
        if hit:
            i_top = next(i for i, p in enumerate(self.produk) if p["kode_item"] == hit[0]["kode_item"])
            lemah = (hit[0]["skor"] < 0.45 and self.cari.kecocokan_kata(teks, i_top) < 1.0
                     and len(self.cari._bersihkan(teks).split()) >= 2)
        if not hit:
            # tidak ada yang lolos ambang: tawarkan yang paling mirip (jika ada kata yang cocok sebagian)
            mirip = [h for h in self.cari.cari(teks, k=3, ambang=0.2) if self.cari.kecocokan_kata(teks, next(i for i, p in enumerate(self.produk) if p["kode_item"] == h["kode_item"])) > 0]
            if not mirip:
                return "Maaf, produk itu tidak ada di katalog Grosir Tera Bulen.", []
            hit, lemah = mirip, True
        elif lemah:
            hit = self.cari.cari(teks, k=3, ambang=0.2)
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
            out.append("Pesanan yang saya catat:" if any(i["jumlah"] for i in items) else "Produk yang Anda maksud:")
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
                if tipe in ("eceran", "warung"):
                    out.append(f"- {p['nama_item']} x{j} {it['satuan']}: {rp(p['harga_' + tipe] * j)}{cat}")
                else:
                    out.append(f"- {p['nama_item']} x{j} {it['satuan']}: eceran {rp(p['harga_eceran']*j)} / warung {rp(p['harga_warung']*j)}{cat}")
                tot_e += p["harga_eceran"] * j; tot_w += p["harga_warung"] * j
                struktur.append({"kode_item": p["kode_item"], "nama_item": p["nama_item"], "jumlah": int(j), "satuan": it["satuan"],
                                 "harga_satuan": int(p["harga_" + tier]), "subtotal": int(p["harga_" + tier] * j), "stok_cukup": bool(cukup)})
            if tot_e:
                if tipe in ("eceran", "warung"):
                    out.append(f"Total: {rp(tot_e if tipe == 'eceran' else tot_w)} (harga {tipe})")
                else:
                    out.append(f"Total: {rp(tot_e)} (harga eceran) atau {rp(tot_w)} (harga warung, khusus akun warung)")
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
        """Hanya bila LLM aktif: kalimat tanpa kata tanya yang memuat angka/kata jumlah dan nama produk, tetapi
        tidak terurai aturan (mis. 'apel d76 sama intra line masing masing 4'), diserahkan ke penafsir LLM."""
        if not self.llm or "?" in teks:
            return False
        kata = set(P.normalisasi_teks(teks).split())
        if kata & KATA_TANYA:
            return False
        ada_jumlah = bool(re.search(r"\d", teks)) or bool(kata & (set(KATA_ANGKA) | {"belas", "puluh", "ratus", "lusin", "masing"}))
        return ada_jumlah and bool(self.cari.cari(teks, k=1, ambang=0.2))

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

    def balas(self, teks, tipe=None):
        intent, yakin = self.intent(teks)
        t = P.normalisasi_teks(teks)
        if intent == "lainnya":   # kueri pendek yang jelas menyebut produk -> pencarian produk
            kata = self.cari._bersihkan(teks).split()
            hit = self.cari.cari(teks, k=1)
            ada_kata_produk = any(self.cari.kata_cocok(t, nt) for t in kata for nt in self.cari.nama_tok)   # ada kata yang persis di nama produk
            if (0 < len(kata) <= 3 and ((hit and hit[0]["skor"] >= BATAS_ATURAN_PENDEK) or ada_kata_produk)) \
                    or self._daftar_kategori(teks) is not None:
                intent = "produk"
        if intent in ("produk", "lainnya") and (self._pesanan_implisit(teks) or self._calon_pesanan_llm(teks)):
            intent = "pemesanan"   # mis. 'indomie goreng 2' atau 'pesan nabati 2000'
        pesanan, produk, perlu, sumber = [], [], False, "aturan"
        if intent == "pemesanan":
            items, ambigu, tak = self.parse_pesanan(teks)
            jawab, pesanan, perlu = self._rakit_pesanan(teks, items, ambigu, tak, tipe)
            ragu = (not items) or bool(ambigu) or bool(tak) or any(i["jumlah"] is None for i in items)
            if self.llm and ragu:   # aturan ragu -> minta LLM menafsirkan, hasilnya divalidasi ke katalog
                tafsir = L.ekstrak_pesanan(self.llm, teks, self.produk)
                if tafsir:
                    itm = [{"produk": p, "jumlah": j, "satuan": p["satuan"]} for p, j in tafsir]
                    teks_tafsir, struktur, _ = self._rakit_pesanan(teks, itm, [], [], tipe)
                    isi = teks_tafsir.split("\n", 1)[-1] if teks_tafsir.startswith("Pesanan") else teks_tafsir
                    jawab = "Saya menafsirkan pesan Anda seperti ini, mohon dicek dulu:\n" + isi
                    pesanan, perlu, sumber = struktur, True, "llm-ekstraksi"   # tafsiran LLM selalu perlu konfirmasi
        elif intent == "produk":
            jawab, produk = self._jawab_produk(teks, tipe)
        elif intent == "keluhan":
            jawab = "Mohon maaf atas ketidaknyamanannya. Ceritakan masalah dan nomor pesanan Anda, nanti pemilik toko menindaklanjuti."
        elif re.search(r"\b(makasih|terima kasih|thanks|trims)\b", t):
            jawab = "Sama-sama! Kabari saja jika perlu bantuan lagi."
        elif re.search(r"\b(halo|hai|hallo|selamat (pagi|siang|sore|malam))\b", t):
            jawab = "Halo! Ada yang bisa dibantu soal produk, harga, stok, atau pesanan di Grosir Tera Bulen?"
        else:
            jawab = "Maaf, saya hanya bisa membantu seputar produk, harga, stok, dan pesanan di Grosir Tera Bulen."
        if self.llm and sumber == "aturan" and intent in ("produk", "pemesanan", "keluhan"):
            natural = L.rangkai_jawaban(self.llm, teks, jawab)   # None bila gagal / tidak lolos validasi
            if natural:
                jawab, sumber = natural, "llm-rangkai"
        return {"intent": intent, "keyakinan": round(yakin, 2), "jawaban": jawab,
                "pesanan": pesanan, "produk": produk, "perlu_konfirmasi": perlu, "sumber": sumber}


BASE_DIR = Path(__file__).resolve().parent


def muat_chatbot(katalog_json=BASE_DIR / "katalog_produk_terabulen.json", train_csv=BASE_DIR / "intent_train.csv", llm=None):
    """llm=None: hanya aturan. llm="auto": pakai LLM jika ada API key (llm.buat_llm_dari_env). Atau beri LLMClient."""
    produk, _ = P.bersihkan_katalog(json.load(open(katalog_json, encoding="utf-8")))
    if llm == "auto":
        llm = L.buat_llm_dari_env()
    return Chatbot(produk.to_dict("records"), pd.read_csv(train_csv), llm=llm)
