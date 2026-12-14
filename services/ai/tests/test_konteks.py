from pathlib import Path

import pandas as pd
import pytest

import preprocessing as P
from chatbot import Chatbot

AI = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def bot():
    d = pd.read_csv(AI.parents[1] / "data/synthetic/katalog_produk_terabulen.csv")
    d["product_id"] = range(1, len(d) + 1)
    produk, _ = P.bersihkan_katalog(d.to_dict("records"))
    return Chatbot(produk.to_dict("records"), pd.read_csv(AI / "intent_train.csv"))


def ngobrol(bot, *pesan, tipe="eceran"):
    riwayat = []
    for teks in pesan:
        hasil = bot.balas(teks, tipe=tipe, riwayat=list(riwayat))
        riwayat += [{"role": "user", "content": teks}, {"role": "assistant", "content": hasil["jawaban"]}]
    return hasil


def riwayat_produk(*nama):
    return [{"role": "assistant", "content": "\n".join(f"- {n}" for n in nama)}]


@pytest.mark.parametrize("teks", ["harganya berapa?", "stoknya masih ada?", "berapa?"])
def test_tanya_lanjutan(bot, teks):
    hasil = bot.balas(teks, tipe="eceran", riwayat=riwayat_produk("TEH PUCUK"))
    assert hasil["sumber"] == "riwayat" and "TEH PUCUK" in hasil["jawaban"]


@pytest.mark.parametrize("teks", ["pesan 5", "mau 5 pcs", "5 aja", "lima", "beli 5 bisa?", "bisa beli 5 gak kak?", "boleh pesan 5 lagi?"])
def test_pesan_lanjutan(bot, teks):
    hasil = bot.balas(teks, tipe="eceran", riwayat=riwayat_produk("TEH PUCUK"))
    assert hasil["pesanan"][0]["jumlah"] == 5 and hasil["pesanan"][0]["nama_item"] == "TEH PUCUK"


def test_lebih_dari_satu_produk_ditanyakan_lalu_dipilih(bot):
    r = riwayat_produk("TEH PUCUK", "ALE ALE")
    tanya = bot.balas("pesan 3", tipe="eceran", riwayat=r)
    assert "yang mana?" in tanya["jawaban"]
    r += [{"role": "user", "content": "pesan 3"}, {"role": "assistant", "content": tanya["jawaban"]}]
    hasil = bot.balas("yang pucuk", tipe="eceran", riwayat=r)
    assert hasil["pesanan"][0]["nama_item"] == "TEH PUCUK" and hasil["pesanan"][0]["jumlah"] == 3


@pytest.mark.parametrize("teks", ["jam buka kapan?", "halo", "makasih", "harga ale ale berapa?", "barangnya rusak", "gak jadi beli 5", "gak bisa pesan"])
def test_pesan_mandiri_tidak_memakai_riwayat(bot, teks):
    assert bot.balas(teks, tipe="eceran", riwayat=riwayat_produk("TEH PUCUK"))["sumber"] != "riwayat"


def test_percakapan_utuh(bot):
    hasil = ngobrol(bot, "harga le minerale berapa?", "pesan 2")
    assert hasil["pesanan"][0]["jumlah"] == 2 and "MINERALE" in hasil["pesanan"][0]["nama_item"]