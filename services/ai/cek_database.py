
import os
import psycopg2
from pathlib import Path
from dotenv import load_dotenv
from urllib.parse import urlparse

# 1. Membaca file .env
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path, override=True)

database_url = os.getenv("DATABASE_URL")

if not database_url:
    raise ValueError("DATABASE_URL belum ditemukan")

parsed = urlparse(database_url)

print("File .env:", env_path)
print("Username:", parsed.username)
print("Host:", parsed.hostname)
print("Port:", parsed.port)

# 2. Membuat satu koneksi database
conn = psycopg2.connect(database_url, sslmode="require")

try:
    cur = conn.cursor()

    # 3. Membaca struktur database
    cur.execute("""
        SELECT table_name, column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position;
    """)

    rows = cur.fetchall()

    print("\n=== STRUKTUR DATABASE SUPABASE ===")
    for table, column, data_type in rows:
        print(f"Tabel: {table} | Kolom: {column} | Tipe: {data_type}")

    # 4. Menampilkan 10 data produk
    cur.execute("""
        SELECT
            p.code,
            p.name,
            c.name AS kategori,
            p.unit,
            p.retail_price,
            p.wholesale_price,
            p.stock,
            p.is_active
        FROM products p
        LEFT JOIN categories c
            ON p.category_id = c.id
        ORDER BY p.id
        LIMIT 10;
    """)

    print("\n=== 10 DATA PRODUK SUPABASE ===")
    for row in cur.fetchall():
        print(row)

    # 5. Mengecek jumlah produk
    cur.execute("""
        SELECT
            COUNT(*) AS total_produk,
            COUNT(*) FILTER (WHERE is_active = TRUE) AS produk_aktif,
            COUNT(*) FILTER (WHERE is_active = FALSE) AS produk_nonaktif
        FROM products;
    """)

    print("\n=== JUMLAH PRODUK ===")
    print(cur.fetchone())

    # 6. Mengecek data produk yang kosong
    cur.execute("""
        SELECT code, name, retail_price, wholesale_price, stock
        FROM products
        WHERE code IS NULL
           OR name IS NULL
           OR retail_price IS NULL
           OR wholesale_price IS NULL
           OR stock IS NULL;
    """)

    print("\n=== DATA PRODUK KOSONG ===")
    hasil_kosong = cur.fetchall()

    if hasil_kosong:
        for row in hasil_kosong:
            print(row)
    else:
        print("Tidak ditemukan data kosong.")

finally:
    cur.close()
    conn.close()
    print("\nKoneksi database ditutup.")
