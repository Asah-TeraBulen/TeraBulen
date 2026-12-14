"""
Memahami pertanyaan lanjutan ("harganya?", "pesan 5", "yang goreng") memakai chat_history.

Sengaja hati-hati: riwayat hanya dipakai bila pesan sekarang tidak bisa berdiri sendiri.
Bila ragu, fungsi mengembalikan None dan chatbot memproses pesan seperti biasa.
"""
import re

if __package__:
    from . import preprocessing as P
else:
    import preprocessing as P

SATUAN = {"pcs", "biji", "buah", "bks", "bungkus", "rcg", "renceng", "dus", "pak", "slop"}
ANGKA = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6,
         "tujuh": 7, "delapan": 8, "sembilan": 9, "sepuluh": 10}
KATA_HARGA = {"harga", "harganya", "berapa", "berapaan"}
KATA_STOK = {"stok", "stoknya", "ada", "tersedia"}
KATA_PESAN = {"pesan", "beli", "order", "minta", "catat", "tambah", "mau", "ambil"}
KATA_GROSIR = {"warung", "warungnya", "grosir", "grosirnya"}
PENGISI = {"itu", "ini", "yang", "tadi", "nya", "kalau", "masih", "aja", "saja", "dong", "ya",
           "deh", "sih", "jadi", "bisa", "boleh", "tolong", "lagi", "nih", "oke", "saya", "aku", "untuk", "eceran", "satuannya", "apakah"}
KATA_LANJUTAN = KATA_HARGA | KATA_STOK | KATA_PESAN | KATA_GROSIR | PENGISI | SATUAN | set(ANGKA)
GAGAL_DITEMUKAN = ("belum ditemukan", "tidak ada di katalog")


def _kata(teks):
    t = re.sub(r"(\d)([a-z])", r"\1 \2", P.normalisasi_teks(teks))
    kata = t.split()
    # "bisa ... gak?" hanya penegas; "gak bisa" (keluhan/batal) sengaja dibiarkan.
    if kata[-1:] == ["tidak"] and {"bisa", "boleh", "ada"} & set(kata):
        kata = kata[:-1]
    return kata


def _produk_dalam(bot, teks):
    """Produk katalog yang namanya disebut utuh dalam teks (nama terpanjang didahulukan)."""
    sisa = f" {P.normalisasi_teks(teks, False)} "
    nama = [(P.normalisasi_teks(p.get(k) or "", False), p)
            for p in bot.produk for k in ("nama_item", "nama_ipos")]
    hasil = []
    for n, p in sorted(nama, key=lambda x: -len(x[0])):
        if n and f" {n} " in sisa:
            sisa = sisa.replace(f" {n} ", " | ")
            if p not in hasil:
                hasil.append(p)
    return hasil


def _produk_terakhir(bot, riwayat):
    for pesan in reversed(riwayat):
        hasil = _produk_dalam(bot, pesan["content"])
        if hasil:
            return hasil
        if any(g in pesan["content"].lower() for g in GAGAL_DITEMUKAN):
            break   # topik terakhir tidak ada di katalog: jangan lompat ke produk lama
    return []


def _jumlah(kata):
    angka = [int(k) if k.isdigit() else ANGKA[k] for k in kata if k.isdigit() or k in ANGKA]
    return angka[0] if len(angka) == 1 and angka[0] > 0 else None


def _jenis(kata):
    k = set(kata)
    if _jumlah(kata) or k & (KATA_PESAN - {"mau"}):
        return "pesan"
    if k & KATA_HARGA:
        return "harga"
    if k & KATA_STOK:
        return "stok"
    return None


def _hasil(intent, jawaban, produk=(), pesanan=(), perlu=False):
    return {"intent": intent, "keyakinan": 1.0, "jawaban": jawaban, "produk": list(produk),
            "pesanan": list(pesanan), "perlu_konfirmasi": perlu, "sumber": "riwayat"}


def jawab_lanjutan(bot, teks, tipe, riwayat):
    """Jawaban untuk pesan lanjutan, atau None bila pesan tidak membutuhkan riwayat."""
    kata = _kata(teks)
    if not kata or not riwayat:
        return None

    jenis, jumlah = _jenis(kata), _jumlah(kata)
    bebas = [k for k in kata if k not in KATA_LANJUTAN and not k.isdigit()]
    terakhir = next((m["content"] for m in reversed(riwayat) if m["role"] == "assistant"), "")

    if bebas:
        # Hanya diterima bila ini jawaban atas pertanyaan "yang mana?".
        if "yang mana?" not in terakhir:
            return None
        cocok = [p for p in _produk_dalam(bot, terakhir)
                 if set(bebas) <= set(_kata(f'{p["nama_item"]} {p.get("nama_ipos") or ""}'))]
        if len(cocok) != 1:
            return None
        sebelum = next((_kata(m["content"]) for m in reversed(riwayat) if m["role"] == "user"), [])
        jenis = jenis or _jenis(sebelum) or "harga"
        jumlah = jumlah or _jumlah(sebelum)
        produk = cocok
    else:
        if not jenis and not set(kata) & KATA_GROSIR:
            return None
        produk = _produk_terakhir(bot, riwayat)
        if not produk:
            return None

    # Harga warung tidak boleh dibuka ke akun eceran: pakai arahan yang sudah ada.
    if tipe == "eceran" and set(kata) & KATA_GROSIR:
        return bot.balas("harga grosir", tipe=tipe)

    if len(produk) > 1:
        nama = " atau ".join(p["nama_item"] for p in produk[:5])
        return _hasil("produk", f"Maksud Anda yang mana? {nama}?",
                      [bot._info_produk(p, tipe) for p in produk[:3]], perlu=True)

    p = produk[0]
    if jenis == "pesan":
        satuan = next((k for k in kata if k in SATUAN), None)
        setara = {"biji": "pcs", "buah": "pcs", "bungkus": "bks", "renceng": "rcg"}
        if satuan and setara.get(satuan, satuan).upper() != p["satuan"]:
            return _hasil("pemesanan",
                          f'{p["nama_item"]} dijual per {p["satuan"]}. Berapa {p["satuan"]} yang diinginkan?',
                          perlu=True)
        jawab, pesanan, perlu = bot._rakit_pesanan(
            teks, [{"produk": p, "jumlah": jumlah, "satuan": p["satuan"]}], [], [], tipe)
        return _hasil("pemesanan", jawab, pesanan=pesanan, perlu=perlu)

    stok = f'stok {p["stok_tersedia"]} {p["satuan"]}' if p["stok_tersedia"] > 0 else "stok habis"
    return _hasil("produk", f'{p["nama_item"]}: {bot._teks_harga(p, tipe)} per {p["satuan"]} ({stok})',
                  [bot._info_produk(p, tipe)])