"""
Uji webhook Telegram tanpa menghubungi Telegram, database, maupun LLM.
Jalankan dari folder services/ai:   python -m pytest tests -q
"""
import asyncio
import json
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import telegram_bot as tg  # noqa: E402

HEADER = "X-Telegram-Bot-Api-Secret-Token"


class BotPalsu:
    def __init__(self):
        self.panggilan = []

    def balas(self, teks, tipe=None):
        self.panggilan.append((teks, tipe))
        if "error" in teks:
            raise RuntimeError("gagal")
        return {"jawaban": f"**Jawaban** untuk: {teks}"}


@pytest.fixture
def env(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "123:ABC")
    monkeypatch.setenv("TELEGRAM_WEBHOOK_SECRET", "rahasia_1")
    monkeypatch.setenv("TELEGRAM_ID_WARUNG", "555, 666")
    tg._SUDAH_DIPROSES.clear()


@pytest.fixture
def ctx(env, monkeypatch):
    bot = BotPalsu()
    terkirim = []

    async def kirim_palsu(cfg, chat_id, teks):
        terkirim.append((chat_id, teks))
        return True

    monkeypatch.setattr(tg, "_kirim", kirim_palsu)
    app = FastAPI()
    app.include_router(tg.buat_router(lambda: bot))
    return TestClient(app), bot, terkirim


def update(teks="halo", user=999, chat=999, tipe_chat="private", id_=1, **extra):
    m = {"message_id": 1, "from": {"id": user, "first_name": "Budi"},
         "chat": {"id": chat, "type": tipe_chat}}
    if teks is not None:
        m["text"] = teks
    m.update(extra)
    return {"update_id": id_, "message": m}


def kirim(client, data, secret="rahasia_1"):
    headers = {HEADER: secret} if secret is not None else {}
    return client.post("/api/v1/telegram/webhook", json=data, headers=headers)


def test_pesan_teks_dibalas(ctx):
    client, bot, terkirim = ctx
    assert kirim(client, update("harga indomie")).status_code == 200
    assert bot.panggilan == [("harga indomie", "eceran")]
    assert terkirim == [(999, "**Jawaban** untuk: harga indomie")]


def test_id_warung_mendapat_tipe_warung(ctx):
    client, bot, _ = ctx
    kirim(client, update("harga gula", user=666))
    assert bot.panggilan[0][1] == "warung"


def test_secret_salah_atau_tidak_ada_ditolak(ctx):
    client, bot, terkirim = ctx
    assert kirim(client, update(), secret="salah").status_code == 403
    assert kirim(client, update(), secret=None).status_code == 403
    assert bot.panggilan == [] and terkirim == []


def test_perintah_start_menyapa_tanpa_memanggil_chatbot(ctx):
    client, bot, terkirim = ctx
    kirim(client, update("/start"))
    kirim(client, update("/start@TeraBulenBot", id_=2))
    assert bot.panggilan == []
    assert [t[1] for t in terkirim] == [tg.PESAN_START, tg.PESAN_START]


def test_update_duplikat_tidak_dibalas_dua_kali(ctx):
    client, _, terkirim = ctx
    kirim(client, update(id_=7))
    kirim(client, update(id_=7))
    assert len(terkirim) == 1


def test_pesan_non_teks_dijawab_sopan(ctx):
    client, bot, terkirim = ctx
    kirim(client, update(teks=None, photo=[{"file_id": "x"}]))
    assert bot.panggilan == []
    assert terkirim[0][1] == tg.PESAN_NON_TEKS


def test_chat_grup_diabaikan(ctx):
    client, bot, terkirim = ctx
    assert kirim(client, update("halo", tipe_chat="group", chat=-100)).status_code == 200
    assert bot.panggilan == [] and terkirim == []


def test_update_bukan_pesan_diabaikan(ctx):
    client, bot, terkirim = ctx
    assert kirim(client, {"update_id": 3, "edited_message": {}}).status_code == 200
    assert bot.panggilan == [] and terkirim == []


def test_error_chatbot_tetap_membalas_dan_200(ctx):
    client, _, terkirim = ctx
    assert kirim(client, update("error")).status_code == 200
    assert terkirim[0][1] == tg.PESAN_GANGGUAN


def test_pesan_terlalu_panjang_dipotong(ctx):
    client, bot, _ = ctx
    kirim(client, update("a" * 900))
    assert len(bot.panggilan[0][0]) == tg.BATAS_PESAN_MASUK


def test_body_bukan_json_diabaikan(ctx):
    client, bot, _ = ctx
    r = client.post("/api/v1/telegram/webhook", content=b"bukan json", headers={HEADER: "rahasia_1"})
    assert r.status_code == 200 and bot.panggilan == []


def test_kirim_memanggil_bot_api_dengan_benar(env, monkeypatch):
    import httpx
    ditangkap = {}

    def handler(request):
        ditangkap["url"] = str(request.url)
        ditangkap["body"] = json.loads(request.content)
        return httpx.Response(200, json={"ok": True})

    asli = httpx.AsyncClient
    monkeypatch.setattr(tg.httpx, "AsyncClient",
                        lambda **kw: asli(transport=httpx.MockTransport(handler), **kw))
    assert asyncio.run(tg._kirim(tg._konfig(), 999, "**Halo**")) is True
    assert ditangkap["url"] == "https://api.telegram.org/bot123:ABC/sendMessage"
    assert ditangkap["body"] == {"chat_id": 999, "text": "Halo"}


def test_kirim_gagal_mengembalikan_false(env, monkeypatch):
    import httpx
    asli = httpx.AsyncClient
    monkeypatch.setattr(
        tg.httpx, "AsyncClient",
        lambda **kw: asli(transport=httpx.MockTransport(lambda r: httpx.Response(401, json={"ok": False})), **kw))
    assert asyncio.run(tg._kirim(tg._konfig(), 999, "halo")) is False


def test_kirim_tanpa_token_mengembalikan_false(monkeypatch):
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    assert asyncio.run(tg._kirim(tg._konfig(), 999, "halo")) is False


def test_format_telegram_menghapus_tebal_dan_membatasi_panjang():
    assert tg.format_telegram("**Indomie** Rp3.500") == "Indomie Rp3.500"
    assert len(tg.format_telegram("a" * 10000)) == tg.BATAS_PESAN_KELUAR