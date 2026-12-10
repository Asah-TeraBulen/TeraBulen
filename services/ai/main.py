from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel, Field

try:
    from .rag import rag_chat
except ImportError:
    from rag import rag_chat

#Router chatbot terstruktur (intent, pencarian produk, parser pesanan)
try:
    from .bot_terstruktur.api import router as bot_router
except ImportError:
    from bot_terstruktur.api import router as bot_router

app = FastAPI(
    title="Chatbot Grosir Tera Bulen",
    description="API layanan chatbot pelanggan Grosir Tera Bulen",
    version="1.0.0"
)

#Pasang endpoint /api/v1/chat/terstruktur
app.include_router(bot_router)


# Struktur satu pesan dalam riwayat percakapan
class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


# Struktur request dari pengguna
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


# Endpoint utama
@app.get("/")
def home():
    return {
        "status": "success",
        "message": "Chatbot Grosir Tera Bulen API siap dijalankan"
    }


# Endpoint pemeriksaan kesehatan API
@app.get("/health")
def health_check():
    return {"status": "healthy"}



# Endpoint chatbot
@app.post("/api/v1/chat")
def chat(request: ChatRequest):
    if not request.message.strip():
        return {
            "status": "error",
            "message": "Pertanyaan tidak boleh kosong."
        }

    history = [
        item.model_dump()
        for item in request.chat_history
    ]

    try:
        jawaban = rag_chat(
            request.message,
            chat_history=history
        )

        return {
            "status": "success",
            "message": request.message,
            "reply": jawaban
        }

    except Exception as error:
        print(f"Error chatbot: {error}")

        return {
            "status": "error",
            "message": "Maaf, chatbot sedang mengalami gangguan. Silakan coba kembali."
        }