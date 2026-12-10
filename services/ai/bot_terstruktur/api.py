"""
Router chatbot terstruktur (intent, pencarian produk, parser pesanan) - Grosir Tera Bulen.

Dipasang ke aplikasi FastAPI di services/ai/main.py lewat app.include_router(router).
Endpoint ini menghasilkan JSON terstruktur (pesanan[], produk[]) untuk keranjang Full-Stack.
Pertanyaan bebas (info toko, keluhan, riwayat percakapan) tetap lewat /api/v1/chat (RAG).
"""
from typing import List, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .chatbot import muat_chatbot

router = APIRouter(prefix="/api/v1/chat/terstruktur", tags=["chatbot-terstruktur"])


# ----------------------------------------------------------------- skema ----
class ChatRequest(BaseModel):
    pesan: str = Field(..., min_length=1, max_length=500, description="Pesan dari pembeli")
    tipe_pembeli: Literal["eceran", "warung"] = Field("eceran", description="Jenis akun pembeli; menentukan harga yang berlaku")


class ItemPesanan(BaseModel):
    kode_item: str
    nama_item: str
    jumlah: int
    satuan: str
    harga_satuan: int
    subtotal: int
    stok_cukup: bool


class InfoProduk(BaseModel):
    kode_item: str
    nama_item: str
    satuan: str
    harga_eceran: int
    harga_warung: int
    harga_berlaku: int
    stok_tersedia: int


class ChatResponse(BaseModel):
    intent: Literal["produk", "pemesanan", "keluhan", "lainnya"]
    keyakinan: float
    jawaban: str
    pesanan: List[ItemPesanan] = []
    produk: List[InfoProduk] = []
    perlu_konfirmasi: bool = False
    sumber: Literal["aturan", "llm-rangkai", "llm-ekstraksi"] = "aturan"   # dari mana jawaban dibuat


# -------------------------------------------------- pemuatan bot (malas) ----
_bot = None


def _ambil_bot():
    """Dimuat saat dipakai pertama kali, supaya kegagalan di sini tidak menggagalkan startup layanan RAG."""
    global _bot
    if _bot is None:
        _bot = muat_chatbot(llm="auto")   # memakai LLM bila ada GROQ_API_KEY / GEMINI_API_KEY / XAI_API_KEY
    return _bot


# -------------------------------------------------------------- endpoint ----
@router.post("", response_model=ChatResponse)
def chat_terstruktur(req: ChatRequest):
    """Proses satu pesan pembeli. Chatbot hanya MEMAHAMI pesan; backend yang memvalidasi stok dan menyimpan pesanan."""
    try:
        return _ambil_bot().balas(req.pesan, tipe=req.tipe_pembeli)
    except Exception as error:
        print(f"Error chatbot terstruktur: {error}")
        raise HTTPException(status_code=503, detail="Chatbot terstruktur sedang mengalami gangguan.")


@router.get("/health")
def health_terstruktur():
    bot = _ambil_bot()
    return {"status": "ok", "jumlah_produk": len(bot.produk), "llm": bot.llm.nama if bot.llm else None}


@router.post("/muat-ulang")
def muat_ulang():
    """Muat ulang katalog dari file (panggil setelah produk, harga, atau stok berubah)."""
    global _bot
    llm = _bot.llm if _bot else "auto"
    _bot = muat_chatbot(llm=llm)
    return {"status": "dimuat ulang", "jumlah_produk": len(_bot.produk)}
