import hmac
import os
import re
from typing import Literal

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

if __package__:
    from .chatbot import muat_chatbot
    from .telegram_bot import buat_router as buat_router_telegram
else:
    from chatbot import muat_chatbot
    from telegram_bot import buat_router as buat_router_telegram

app = FastAPI(
    title="Chatbot Grosir Tera Bulen",
    description="API layanan chatbot pelanggan Grosir Tera Bulen",
    version="1.0.0"
)

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()

    if any(
        error.get("loc", ())[-1:] == ("message",)
        and error.get("type") == "string_too_short"
        for error in errors
    ):
        pesan = "Pertanyaan tidak boleh kosong. Silakan masukkan pertanyaan Anda."

    elif any(
        error.get("loc", ())[-1:] == ("message",)
        and error.get("type") == "string_too_long"
        for error in errors
    ):
        pesan = "Pertanyaan terlalu panjang. Maksimal 500 karakter."

    elif any(
        error.get("loc", ())[-1:] == ("tipe_pembeli",)
        for error in errors
    ):
        pesan = "Jenis pembeli tidak valid. Pilih eceran, warung, atau owner."

    else:
        pesan = "Format permintaan tidak valid. Periksa kembali data yang dikirim."

    return JSONResponse(
        status_code=422,
        content={
            "status": "error",
            "message": pesan
        }
    )

# Memuat chatbot saat pertama kali diperlukan.
_bot = None


def _ambil_bot():
    global _bot

    if _bot is None:
        _bot = muat_chatbot(llm="auto")

    return _bot


# Webhook WhatsApp Cloud API (dinonaktifkan sementara, whatsapp.py tidak ada).
# app.include_router(buat_router(_ambil_bot))

# Webhook Telegram memakai chatbot yang sama dengan /api/v1/chat.
app.include_router(buat_router_telegram(_ambil_bot))


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=500,
        description="Pertanyaan pelanggan, maksimal 500 karakter"
    )
    chat_history: list[ChatMessage] = Field(
        default_factory=list,
        description="Riwayat percakapan sebelumnya"
    )
    tipe_pembeli: Literal["eceran", "warung", "owner"] = Field(
        default="eceran",
        description="Jenis akun pelanggan"
    )


@app.get("/")
def home():
    return {
        "status": "success",
        "message": "Chatbot Grosir Tera Bulen API siap dijalankan"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/api/v1/chat")
def chat(
    request: ChatRequest,
    internal_key: str | None = Header(default=None, alias="X-Internal-Key")
):
    expected_key = os.getenv("AI_INTERNAL_KEY", "")

    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="AI_INTERNAL_KEY belum dikonfigurasi."
        )

    if not internal_key or not hmac.compare_digest(internal_key, expected_key):
        raise HTTPException(
            status_code=403,
            detail="Akses tidak diizinkan."
        )
    if not request.message.strip():
        return {
            "status": "error",
            "message": "Pertanyaan tidak boleh kosong."
        }

    try:
        hasil = _ambil_bot().balas(
            request.message,
            tipe=request.tipe_pembeli,
            riwayat=[m.model_dump() for m in request.chat_history]
        )

        intent_ai = hasil["intent"]
        teks = request.message.lower()

        if intent_ai == "produk":
            intent_node = "product_info"

        elif intent_ai == "pemesanan":
            intent_node = "order_parse"

        elif intent_ai == "keluhan":
            intent_node = "out_of_scope"

        elif re.search(
            r"\b(makasih|terima kasih|thanks|trims|halo|hai|hallo|selamat (pagi|siang|sore|malam))\b",
            teks
        ):
            intent_node = "greeting"

        else:
            intent_node = "out_of_scope"

        return {
            "status": "success",
            "message": request.message,
            "reply": hasil["jawaban"],
            "intent": intent_node,
            "products": hasil["produk"],
            "parsed_order": [
                {
                    "product_id": item["product_id"],
                    "query": item["nama_item"],
                    "requested_qty": item["jumlah"]
                }
                for item in hasil["pesanan"]
            ]
        }

    except Exception as error:
        print(f"Error chatbot: {error}")

        return {
            "status": "error",
            "message": "Maaf, chatbot sedang mengalami gangguan. Silakan coba kembali."
        }