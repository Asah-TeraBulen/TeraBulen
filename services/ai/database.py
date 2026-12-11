import os

import pandas as pd
import psycopg2
from dotenv import load_dotenv


# Lokasi .env berada di folder services/ai
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def load_catalog():
    """
    Mengambil seluruh produk aktif dari PostgreSQL.
    PostgreSQL menjadi sumber utama data produk chatbot.
    """

    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise RuntimeError("DATABASE_URL belum ditemukan di file .env")

    query = """
        SELECT
            p.id AS product_id,
            p.code AS kode_item,
            p.name AS nama_item,
            p.ipos_name AS nama_ipos,
            c.code AS kode_jenis,
            c.name AS kategori,
            p.unit AS satuan,
            p.retail_price AS harga_eceran,
            p.wholesale_price AS harga_warung,
            p.stock AS stok_tersedia
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.is_active = TRUE
        ORDER BY p.name ASC;
    """

    connection = None

    try:
        connection = psycopg2.connect(
            database_url,
            sslmode="require",
            connect_timeout=10
        )

        df = pd.read_sql_query(query, connection)

        if df.empty:
            raise RuntimeError("Tidak ada produk aktif di database.")

        return df

    except Exception as error:
        raise RuntimeError(
            f"Gagal mengambil katalog dari PostgreSQL: {error}"
        ) from error

    finally:
        if connection is not None:
            connection.close()


def load_catalog_records():
    """
    Mengembalikan katalog dalam bentuk list of dictionary,
    agar dapat digunakan oleh chatbot terstruktur Faiz.
    """
    df = load_catalog()
    return df.to_dict(orient="records")

def load_store_whatsapp():
    """
    Mengambil nomor WhatsApp toko dari PostgreSQL.
    """
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise RuntimeError("DATABASE_URL belum ditemukan di file .env")

    connection = None

    try:
        connection = psycopg2.connect(
            database_url,
            sslmode="require",
            connect_timeout=10
        )

        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT whatsapp FROM store WHERE id = 1"
            )
            row = cursor.fetchone()

        if not row or not row[0]:
            raise RuntimeError("Nomor WhatsApp toko belum tersedia.")

        return str(row[0]).strip()

    except Exception as error:
        raise RuntimeError(
            f"Gagal mengambil nomor WhatsApp toko: {error}"
        ) from error

    finally:
        if connection is not None:
            connection.close()