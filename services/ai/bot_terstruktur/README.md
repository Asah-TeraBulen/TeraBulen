# bot_terstruktur: chatbot terstruktur (intent, pencarian produk, parser pesanan)

Subpaket di dalam `services/ai`. Menghasilkan **JSON terstruktur** (`pesanan[]`, `produk[]`) untuk keranjang Full-Stack.
Pertanyaan bebas (info toko, keluhan, riwayat percakapan) tetap lewat `POST /api/v1/chat` (RAG).
Tidak ada file RAG yang diubah; semua kode di folder ini terpisah.

## Cara memasang (3 langkah)

**1. Salin folder ini** ke `services/ai/bot_terstruktur/`.

**2. Tambah 4 baris di `services/ai/main.py`**, setelah blok `import rag_chat` dan setelah `app = FastAPI(...)`:

```python
try:
    from .bot_terstruktur.api import router as bot_router
except ImportError:
    from bot_terstruktur.api import router as bot_router

app.include_router(bot_router)
```

**3. Tambah dependensi** ke `services/ai/requirements.txt`:

```
scikit-learn>=1.3
numpy>=1.24
openai>=1.0
```

(`pandas`, `fastapi`, `pydantic` sudah ada.)

## Endpoint

| Method | Path | Fungsi |
|---|---|---|
| POST | `/api/v1/chat/terstruktur` | Proses satu pesan pembeli, balasan JSON terstruktur |
| GET | `/api/v1/chat/terstruktur/health` | Cek hidup dan jumlah produk dimuat |
| POST | `/api/v1/chat/terstruktur/muat-ulang` | Muat ulang katalog setelah file berubah |

Request:
```json
{"pesan": "pesen mie goreng 2 aja", "tipe_pembeli": "warung"}
```
`tipe_pembeli`: `eceran` (default) atau `warung`. `pesan`: 1-500 karakter.

Response:
```json
{
  "intent": "produk | pemesanan | keluhan | lainnya",
  "keyakinan": 0.0,
  "jawaban": "teks balasan",
  "pesanan": [{"kode_item": "", "nama_item": "", "jumlah": 0, "satuan": "",
               "harga_satuan": 0, "subtotal": 0, "stok_cukup": true}],
  "produk": [{"kode_item": "", "nama_item": "", "satuan": "", "harga_eceran": 0,
              "harga_warung": 0, "harga_berlaku": 0, "stok_tersedia": 0}],
  "perlu_konfirmasi": false,
  "sumber": "aturan | llm-rangkai | llm-ekstraksi"
}
```
Kalau terjadi gangguan, endpoint mengembalikan HTTP 503 (beda dengan `/api/v1/chat` yang membalas 200 dengan `status: error`).

## Konfigurasi (satu `.env` untuk dua layanan)

`rag.py` memanggil `load_dotenv`, jadi `GROQ_API_KEY` yang sama otomatis terbaca oleh folder ini. Tanpa API key, chatbot tetap jalan memakai aturan lokal.
Opsional di `.env`:
```
LLM_PROVIDER=groq
LLM_MODEL_GROQ=openai/gpt-oss-20b
```
Tanpa `LLM_MODEL_GROQ`, model bawaan folder ini adalah `llama-3.3-70b-versatile`, bukan model yang dipakai RAG.

## Keterbatasan saat ini

- Harga dan stok dibaca dari `katalog_produk_terabulen.json`, **belum** dari Supabase seperti `rag.py`, sehingga bisa berbeda dengan data live. Panggil `/muat-ulang` setelah file berubah.
- Chatbot ini tidak menyimpan riwayat percakapan dan tidak punya info toko; pertanyaan seperti itu sebaiknya diarahkan FS ke `/api/v1/chat`.
- Classifier intent belum andal untuk pertanyaan info toko (mis. "bisa bayar pake qris?" terbaca *pemesanan*), jadi jangan dipakai untuk memilah rute.
- Data intent dan evaluasi bersifat sintetis; akurasi pada pembeli nyata belum diuji.
