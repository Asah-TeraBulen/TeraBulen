"""
Integrasi Telegram Bot - Chatbot Grosir Tera Bulen (Tim A26-CS075)

Alur:
  Pelanggan kirim pesan ke bot Telegram
    -> Telegram memanggil  POST /api/v1/telegram/webhook
    -> pesan dibalas oleh chatbot yang SAMA dengan /api/v1/chat dan webhook WhatsApp
    -> balasan dikirim kembali lewat Bot API (sendMessage)

Konfigurasi lewat environment variable (lihat .env.example):
  TELEGRAM_BOT_TOKEN       token dari @BotFather
  TELEGRAM_WEBHOOK_SECRET  teks rahasia buatan tim (A-Z a-z 0-9 _ -), dikirim Telegram pada
                           header X-Telegram-Bot-Api-Secret-Token agar hanya Telegram yang bisa
                           memicu bot
  TELEGRAM_ID_WARUNG       daftar ID pengguna Telegram pelanggan warung (harga grosir),
                           pisahkan dengan koma
"""
import hmac
import logging
import os
import re
from collections import OrderedDict

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool

log = logging.getLogger("telegram")

BATAS_PESAN_MASUK = 500     # sama dengan batas ChatRequest.message pada /api/v1/chat
BATAS_PESAN_KELUAR = 4000   # batas teks Telegram 4096 karakter, disisakan margin
PESAN_GANGGUAN = "Maaf, chatbot sedang mengalami gangguan. Silakan coba kembali."
PESAN_NON_TEKS = (
    "Maaf, saat ini saya hanya bisa membaca pesan teks. "
    "Silakan tulis pertanyaan atau pesanan Anda."
)
PESAN_START = (
    "Halo! Saya asisten Grosir Tera Bulen. "
    "Saya bisa membantu soal produk, harga, stok, dan pesanan. "
    "Contoh: \"harga indomie goreng berapa?\" atau \"mau pesan teh pucuk 5 botol\"."
)

# Telegram mengirim ulang update jika webhook lambat/gagal; update_id yang sudah
# diproses dicatat agar tidak dibalas dua kali (dalam memori, per instance).
_SUDAH_DIPROSES = OrderedDict()
_MAKS_RIWAYAT = 2000


# ------------------------------------------------------------------ konfigurasi ----
def _konfig():
    """Dibaca setiap request agar perubahan env (dan pengujian) langsung berlaku."""
    return {
        "token": os.getenv("TELEGRAM_BOT_TOKEN", ""),
        "secret": os.getenv("TELEGRAM_WEBHOOK_SECRET", ""),
        "id_warung": {
            i.strip() for i in os.getenv("TELEGRAM_ID_WARUNG", "").split(",") if i.strip()
        },
    }


# ---------------------------------------------------------------------- utilitas ----
def format_telegram(teks):
    """Telegram dikirim sebagai teks biasa: hapus penanda tebal markdown dan batasi panjang."""
    teks = re.sub(r"\*\*(.+?)\*\*", r"\1", str(teks))
    return teks[:BATAS_PESAN_KELUAR]


def ekstrak_pesan(update):
    """
    Ambil pesan dari satu update Telegram. Mengembalikan None jika update bukan pesan
    biasa (mis. edit pesan, anggota grup baru) atau bukan dari chat pribadi.
    Bot hanya melayani chat pribadi agar tidak membalas semua obrolan di grup.
    """
    m = update.get("message")
    if not m:
        return None
    chat = m.get("chat", {})
    if chat.get("type") != "private":
        return None
    return {
        "id": update.get("update_id"),
        "chat_id": chat.get("id"),
        "user_id": str((m.get("from") or {}).get("id", "")),
        "nama": (m.get("from") or {}).get("first_name"),
        "teks": m.get("text"),
    }


def _sudah_diproses(id_update):
    if id_update is None:
        return False
    if id_update in _SUDAH_DIPROSES:
        return True
    _SUDAH_DIPROSES[id_update] = True
    while len(_SUDAH_DIPROSES) > _MAKS_RIWAYAT:
        _SUDAH_DIPROSES.popitem(last=False)
    return False


async def _kirim(cfg, chat_id, teks):
    """Kirim pesan teks lewat Bot API. Mengembalikan True jika diterima Telegram."""
    if not cfg["token"]:
        log.error("TELEGRAM_BOT_TOKEN belum diisi")
        return False

    url = f"https://api.telegram.org/bot{cfg['token']}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(url, json={"chat_id": chat_id, "text": format_telegram(teks)})
        if r.status_code >= 400:
            # Token tidak ditampilkan di log; isi error dari Telegram cukup untuk debugging.
            log.error("Gagal kirim Telegram (%s): %s", r.status_code, r.text[:300])
            return False
        return True
    except httpx.HTTPError as error:
        # str(error) pada httpx dapat memuat URL (berisi token), jadi hanya nama kelasnya yang dicatat.
        log.error("Gagal menghubungi Telegram: %s", type(error).__name__)
        return False


async def _proses_pesan(pesan, cfg, ambil_bot):
    chat_id = pesan["chat_id"]
    if chat_id is None:
        return

    teks = (pesan["teks"] or "").strip()
    if pesan["teks"] is None:
        await _kirim(cfg, chat_id, PESAN_NON_TEKS)
        return
    if not teks:
        return
    if teks.split()[0].split("@")[0].lower() == "/start":
        await _kirim(cfg, chat_id, PESAN_START)
        return

    teks = teks[:BATAS_PESAN_MASUK]

    # Akun Telegram hanya mendapat harga eceran atau warung. Tipe "owner" (yang
    # menampilkan kedua harga) sengaja tidak tersedia lewat Telegram.
    tipe = "warung" if pesan["user_id"] in cfg["id_warung"] else "eceran"

    try:
        hasil = await run_in_threadpool(lambda: ambil_bot().balas(teks, tipe=tipe))
        jawaban = hasil["jawaban"]
    except Exception as error:
        log.exception("Chatbot gagal membalas: %s", error)
        jawaban = PESAN_GANGGUAN

    await _kirim(cfg, chat_id, jawaban)


# ------------------------------------------------------------------------ router ----
def buat_router(ambil_bot):
    """`ambil_bot` adalah fungsi yang mengembalikan instance Chatbot (lihat main.py)."""
    router = APIRouter(prefix="/api/v1/telegram", tags=["Telegram"])

    @router.post("/webhook")
    async def terima_webhook(request: Request):
        """Menerima update dari Telegram dan membalas pesan pelanggan."""
        cfg = _konfig()

        if cfg["secret"]:
            header = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
            if not hmac.compare_digest(header, cfg["secret"]):
                raise HTTPException(status_code=403, detail="Secret token tidak valid")
        else:
            log.warning("TELEGRAM_WEBHOOK_SECRET kosong: asal webhook TIDAK diverifikasi")

        try:
            update = await request.json()
        except ValueError:
            return {"status": "ignored"}
        if not isinstance(update, dict):
            return {"status": "ignored"}

        # Selalu balas 200 agar Telegram tidak mengirim ulang berulang-ulang.
        pesan = ekstrak_pesan(update)
        if pesan and not _sudah_diproses(pesan["id"]):
            await _proses_pesan(pesan, cfg, ambil_bot)
        return {"status": "ok"}

    return router