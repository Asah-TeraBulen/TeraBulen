import json
import logging
import os
import re

log = logging.getLogger("chatbot.llm")

class LLMError(Exception):
    """Error layanan LLM yang sudah dikategorikan."""

    def __init__(self, kategori, pesan):
        super().__init__(pesan)
        self.kategori = kategori

PENYEDIA = {
    "xai":    {"base_url": "https://api.x.ai/v1",                                          "env": "XAI_API_KEY",    "model": "grok-4-1-fast-non-reasoning"},
    "gemini": {"base_url": "https://generativelanguage.googleapis.com/v1beta/openai/",    "env": "GEMINI_API_KEY", "model": "gemini-2.5-flash"},
    "groq":   {"base_url": "https://api.groq.com/openai/v1",                               "env": "GROQ_API_KEY",   "model": "llama-3.3-70b-versatile"},
}


def _ambil_kunci(nama_env):
    """Kunci dari environment variable, atau dari Colab Secrets bila dijalankan di Colab."""
    kunci = os.environ.get(nama_env)
    if kunci:
        return kunci
    try:
        from google.colab import userdata
        return userdata.get(nama_env)
    except Exception:
        return None


class LLMClient:
    def __init__(self, penyedia=None, api_key=None, model=None, timeout=20):
        penyedia = penyedia or os.environ.get("LLM_PROVIDER")
        if not penyedia:   # pilih otomatis: penyedia pertama yang kuncinya tersedia
            penyedia = next((p for p, c in PENYEDIA.items() if _ambil_kunci(c["env"])), None)
        if penyedia not in PENYEDIA:
            raise RuntimeError("Tidak ada API key. Set XAI_API_KEY, GEMINI_API_KEY, atau GROQ_API_KEY.")
        cfg = PENYEDIA[penyedia]
        api_key = api_key or _ambil_kunci(cfg["env"])
        if not api_key:
            raise RuntimeError(f"API key untuk '{penyedia}' belum diisi ({cfg['env']}).")
        from openai import OpenAI   # dipasang: pip install openai
        self.penyedia = penyedia
        self.model = model or os.environ.get(f"LLM_MODEL_{penyedia.upper()}") or os.environ.get("LLM_MODEL") or cfg["model"]
        self.timeout = timeout
        self.statistik = {"panggilan": 0, "berhasil": 0, "gagal": 0}   # bukti penggunaan API (untuk laporan)
        self._client = OpenAI(api_key=api_key, base_url=cfg["base_url"], timeout=timeout, max_retries=1)

    @property
    def nama(self):
        return f"{self.penyedia}:{self.model}"

    def chat(self, system, user, temperature=0.2, max_tokens=500):
        self.statistik["panggilan"] += 1
        kw = {"model": self.model, "temperature": temperature,
              "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        berpikir = self.penyedia == "gemini" or (self.penyedia == "groq" and "gpt-oss" in self.model.lower())
        if berpikir:
            max_tokens = max(max_tokens, 4096)
            kw["reasoning_effort"] = "low"
        kw["max_completion_tokens" if self.penyedia == "groq" else "max_tokens"] = max_tokens
        try:
            try:
                r = self._client.chat.completions.create(**kw)
            except Exception as e:   
                teks = str(e).lower()
                if "reasoning" in teks and "reasoning_effort" in kw:
                    kw.pop("reasoning_effort")
                elif "max_completion_tokens" in teks and "max_completion_tokens" in kw:
                    kw["max_tokens"] = kw.pop("max_completion_tokens")
                else:
                    raise
                log.info("Parameter ditolak, diulang tanpa parameter itu: %s", e)
                r = self._client.chat.completions.create(**kw)
        except Exception as e:
            self.statistik["gagal"] += 1

            from openai import (
                RateLimitError,
                APITimeoutError,
                APIConnectionError,
                APIStatusError,
            )

            if isinstance(e, RateLimitError):
                raise LLMError(
                    "kuota",
                    "Layanan AI sedang mencapai batas penggunaan. Silakan coba beberapa saat lagi."
                ) from e

            if isinstance(e, APITimeoutError):
                raise LLMError(
                    "timeout",
                    "Layanan AI sedang lambat merespons. Silakan coba kembali."
                ) from e

            if isinstance(e, APIConnectionError):
                raise LLMError(
                    "koneksi",
                    "Layanan AI sedang tidak dapat dihubungi. Silakan coba kembali."
                ) from e

            if isinstance(e, APIStatusError):
                raise LLMError(
                    "layanan",
                    "Layanan AI sedang mengalami gangguan. Silakan coba kembali."
                ) from e

            raise
        self.statistik["berhasil"] += 1
        return r.choices[0].message.content or ""

    def daftar_model(self):
        """Nama-nama model yang benar-benar tersedia di akun Anda (isi LLM_MODEL dengan salah satunya)."""
        return sorted(m.id.replace("models/", "", 1) for m in self._client.models.list())


def buat_llm_dari_env():
    """LLMClient jika ada API key, selain itu None (chatbot berjalan tanpa LLM)."""
    try:
        return LLMClient()
    except Exception as e:
        log.info("LLM tidak aktif: %s", e)
        return None


#  validasi hasil
def _angka(teks):
    """Himpunan angka dalam teks; titik pemisah ribuan dibuang ('Rp7.000' -> '7000')."""
    return {a.replace(".", "").strip(".") for a in re.findall(r"\d[\d\.]*", teks) if a.strip(".")}



KATA_JANJI = ("gratis", "diskon", "promo", "cashback", "potongan", "bonus", "garansi", "free ", "murah banget")


def terlandasi(jawaban_llm, jawaban_dasar, pertanyaan):
    """True bila jawaban LLM tidak memuat angka baru (harga/jumlah/stok) di luar jawaban dasar dan pertanyaan."""
    if not jawaban_llm or len(jawaban_llm.strip()) < 15:
        return False
    if len(jawaban_llm) > 3 * len(jawaban_dasar) + 200:
        return False
    kecil, dasar = jawaban_llm.lower(), jawaban_dasar.lower()
    if any(k in kecil and k not in dasar for k in KATA_JANJI):
        return False   # janji (gratis/diskon/...) yang tidak ada di jawaban dasar
    a_llm, a_dasar = _angka(jawaban_llm), _angka(jawaban_dasar)
    if not a_llm <= (a_dasar | _angka(pertanyaan)):
        return False   # ada angka baru (harga/jumlah/stok karangan)
    return len(a_llm & a_dasar) >= 0.5 * len(a_dasar)   # angka penting dari jawaban dasar harus dipertahankan


# tugas
SISTEM_RANGKAI = (
    "Kamu asisten ramah Grosir Tera Bulen (toko grosir). Tulis ulang JAWABAN_DASAR menjadi balasan singkat "
    "berbahasa Indonesia yang natural dan sopan. ATURAN KETAT: gunakan HANYA fakta, angka, harga, stok, dan nama "
    "produk yang ada di JAWABAN_DASAR; jangan menambah, mengubah, atau mengarang angka atau produk; jangan menjanjikan "
    "hal yang tidak ada di JAWABAN_DASAR; maksimal 6 baris; pertahankan penulisan 'Rp'.")


# Jawaban berisi penolakan/ketidakpastian TIDAK boleh ditulis ulang LLM: risiko LLM mengubahnya jadi "tentu ada!".
HINDARI_REWRITE = ("maaf", "tidak ada", "tidak ditemukan", "habis", "tidak cukup", "mirip", "yang mana",
                   "berapa jumlah", "untuk memesan", "mohon sebutkan")


def aman_ditulis_ulang(jawaban_dasar):
    return not any(k in jawaban_dasar.lower() for k in HINDARI_REWRITE)


def rangkai_jawaban(llm, pertanyaan, jawaban_dasar):
    """Balasan yang lebih natural; None jika tidak aman/gagal/tidak lolos validasi (pakai jawaban dasar)."""
    if not aman_ditulis_ulang(jawaban_dasar):
        return None
    try:
        hasil = llm.chat(SISTEM_RANGKAI, f"PERTANYAAN PEMBELI: {pertanyaan}\n\nJAWABAN_DASAR:\n{jawaban_dasar}", temperature=0.3)
    except Exception as e:
        log.warning("LLM gagal (rangkai): %s", e)
        return None
    hasil = hasil.strip()
    if not terlandasi(hasil, jawaban_dasar, pertanyaan):
        log.warning("Jawaban LLM ditolak (angka/isi tidak sesuai jawaban dasar)")
        return None
    return hasil


SISTEM_EKSTRAKSI = (
    "Kamu mengekstrak pesanan dari pesan pembeli grosir. Pilih kode_item HANYA dari DAFTAR PRODUK. "
    "Pembeli bisa mengetik dengan typo, singkatan, atau angka dalam kata (tiga, sepuluh). "
    'Balas JSON murni tanpa teks lain, format: {"items":[{"kode_item":"...","jumlah":3}]}. '
    "jumlah harus bilangan bulat > 0. Jika produk tidak ada di daftar atau jumlah tidak jelas, JANGAN ditebak; "
    'jangan masukkan ke items. Jika tidak ada pesanan: {"items":[]}.')


def _json_dari(teks):
    teks = re.sub(r"```(?:json)?", "", teks).strip()
    m = re.search(r"\{.*\}", teks, flags=re.S)
    return json.loads(m.group(0) if m else teks)


def ekstrak_pesanan(llm, teks, produk):
    """Daftar [(produk_dict, jumlah)] yang SUDAH divalidasi ke katalog; None jika LLM gagal/keluaran rusak."""
    daftar = "\n".join(f"{p['kode_item']} | {p['nama_item']} | {p['satuan']}" for p in produk)
    try:
        data = _json_dari(llm.chat(SISTEM_EKSTRAKSI, f"DAFTAR PRODUK:\n{daftar}\n\nPESAN: {teks}", temperature=0))
    except LLMError:
        raise
    except Exception as e:
        log.warning("LLM gagal (ekstraksi): %s", e)
        return None
    by_kode = {p["kode_item"]: p for p in produk}
    hasil, dilihat = [], set()
    for it in data.get("items", []) if isinstance(data, dict) else []:
        try:
            kode, jml = str(it["kode_item"]).strip().upper(), int(it["jumlah"])
        except Exception:
            continue
        if kode in by_kode and 0 < jml <= 10000 and kode not in dilihat:   # kode karangan LLM dibuang
            hasil.append((by_kode[kode], jml)); dilihat.add(kode)
    return hasil
