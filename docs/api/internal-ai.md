# Kontrak Internal Layanan AI (`services/ai`)

Dokumen ini mendefinisikan antarmuka HTTP antara backend utama (`apps/api/src/controllers/chat.js`) dan layanan chatbot AI (`services/ai/main.py`).

## Endpoint

`POST {AI_SERVICE_URL}/api/v1/chat`

### Header Request

| Header | Wajib | Keterangan |
|---|---|---|
| `Content-Type` | Ya | `application/json` |
| `X-Internal-Key` | Opsional (produksi: wajib) | Berisi nilai `AI_INTERNAL_KEY` bila disetel di environment `apps/api`. |

### Request Body (`ChatRequest`)

```json
{
  "message": "Berapa harga Indomie goreng?",
  "chat_history": [
    { "role": "user", "content": "Halo" },
    { "role": "assistant", "content": "Halo! Ada yang bisa dibantu?" }
  ],
  "tipe_pembeli": "eceran"
}
```

| Field | Tipe | Aturan |
|---|---|---|
| `message` | `string` | Wajib diisi; 1–500 karakter di `services/ai` (1–1000 di `apps/api`). |
| `chat_history` | `array` | Daftar `{ role: "user" \| "assistant", content: string }`, maks. 10 pesan terakhir dari tabel `chat_messages`. |
| `tipe_pembeli` | `string` | Salah satu dari `"eceran"`, `"warung"`, `"owner"`. |

### Response Body (`200 OK`)

```json
{
  "status": "success",
  "message": "Berapa harga Indomie goreng?",
  "reply": "Indomie Goreng tersedia Rp 3.500/pcs (stok 26).",
  "intent": "product_info",
  "products": [18],
  "parsed_order": [
    {
      "product_id": 18,
      "query": "Indomie Goreng",
      "requested_qty": 2
    }
  ]
}
```

| Field | Tipe | Keterangan |
|---|---|---|
| `status` | `string` | `"success"` atau `"error"`. Jika `"error"`, backend `apps/api` mengembalikan `503 CHAT_UNAVAILABLE` ke klien dan tidak menyimpan pesan. |
| `reply` | `string` | Teks balasan bot. Backend membersihkan format markdown `**...**`. |
| `intent` | `string \| null` | Dipetakan ke `"greeting"`, `"product_info"`, `"order_parse"`, atau `"out_of_scope"`. |
| `products` | `number[] \| object[]` | Daftar ID produk (maks. 3 yang ditampilkan); backend mengambil harga & stok terbaru dari PostgreSQL. |
| `parsed_order` | `array \| null` | Daftar item pesanan hasil parsing `{ product_id, query, requested_qty }` yang divalidasi ulang oleh backend terhadap stok & harga di DB. |

### Penanganan Timeout & Kegagalan di `apps/api`

- `apps/api` menunggu respons maksimal `AI_TIMEOUT_MS` milidetik (default `30000` ms).
- Bila terjadi `TimeoutError`, gagal koneksi, HTTP non-2xx, atau `status !== "success"`, backend membalas `503 CHAT_UNAVAILABLE` dengan pesan ramah ke pembeli.
