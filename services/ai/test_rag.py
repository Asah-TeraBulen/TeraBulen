
from services.ai.rag import rag_chat

daftar_pertanyaan = [
    "Ada Teh Pucuk?",
    "Kalau beli Teh Pucuk, berapa harga untuk warung?",
    "Apakah stok Indomie Goreng masih tersedia?",
    "Apakah ada susu UHT?",
    "Apa alamat dan jam buka toko?"
]

for pertanyaan in daftar_pertanyaan:
    print("\n" + "=" * 60)
    print("PELANGGAN:", pertanyaan)

    jawaban = rag_chat(pertanyaan)

    print("CHATBOT:", jawaban)
