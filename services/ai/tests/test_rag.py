import importlib
import sys

import pandas as pd
import psycopg2


class KoneksiPalsu:
    def close(self):
        pass


def test_produk_baru_tanpa_deskripsi_tetap_bisa_dicari(monkeypatch):
    katalog = pd.DataFrame([{
        "kode_item": "BARU001", "nama_item": "SIRUP MARJAN", "kategori": "Minuman & Kopi Sachet",
        "satuan": "PCS", "harga_eceran": 20000, "harga_warung": 19000, "stok_tersedia": 5,
    }])
    monkeypatch.setenv("DATABASE_URL", "postgres://tes")
    monkeypatch.setattr(psycopg2, "connect", lambda *a, **k: KoneksiPalsu())
    monkeypatch.setattr(pd, "read_sql_query", lambda *a, **k: katalog.copy())
    monkeypatch.delitem(sys.modules, "rag", raising=False)

    rag = importlib.import_module("rag")
    try:
        assert rag.hybrid_search("sirup marjan")["kode_item"].tolist() == ["BARU001"]
        assert rag.df_rag["deskripsi_produk"][0] == "Produk dalam kategori Minuman & Kopi Sachet."
    finally:
        sys.modules.pop("rag", None)