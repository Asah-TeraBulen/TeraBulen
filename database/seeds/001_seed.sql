-- Dibuat dari data/synthetic/katalog_produk_terabulen.csv. Aman dijalankan ulang:
-- produk yang sudah ada tidak ditimpa, supaya stok dan nama yang diubah pemilik tetap.

insert into store (id, name, address, lat, lng, whatsapp, opening_hours, qris_merchant_name) values (
  1,
  'Grosir Tera Bulen',
  'Ruko Raoseun House Kav. VII, Jl. Manisi, Kel. Cipadung, Kota Bandung',
  -6.927149636343677,
  107.720405350392,
  '6282118854212',
  '[
    {"day": 0, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 1, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 2, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 3, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 4, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 5, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 6, "open": "07:00", "close": "18:00", "closed": false}
  ]'::jsonb,
  'TOKO TERA BULEN'
)
on conflict (id) do update set
  name = excluded.name,
  address = excluded.address,
  lat = excluded.lat,
  lng = excluded.lng,
  whatsapp = excluded.whatsapp,
  opening_hours = excluded.opening_hours,
  qris_merchant_name = excluded.qris_merchant_name;

insert into categories (code, name) values
  ('CAM', 'Sembako & Kebutuhan Pokok'),
  ('DET', 'Sabun & Kebutuhan Rumah Tangga'),
  ('MKN', 'Makanan & Mie Instan'),
  ('MNM', 'Minuman & Kopi Sachet'),
  ('RKK', 'Rokok')
on conflict (code) do update set name = excluded.name;

-- name sementara sama dengan nama IPOS sampai nama tampil disepakati.
insert into products (code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock, ipos_sold_total)
select v.code, v.name, v.name, c.id, v.unit, v.retail_price, v.wholesale_price, v.stock, v.ipos_sold_total
from (values
  ('SEMB027', 'INDOMIE AB', 'MKN', 'PCS', 3000, 2700, 11, 612),
  ('MINUM54', 'TEH PUCUK', 'MNM', 'PCS', 3000, 2750, 8, 568),
  ('MINUM0207', 'LE MINERALE 600ml', 'MNM', 'PCS', 2500, 2000, 117, 449),
  ('MAD002', 'TEPUNG GATOT KACA', 'CAM', 'PCS', 11000, 10500, 39, 310),
  ('AMG001', 'MINYAK AMAGO 250 ML', 'CAM', 'PCS', 7000, 6500, 15, 308),
  ('OT011', 'TANGGO 110GR', 'MKN', 'PCS', 5000, 4800, 96, 300),
  ('MINUM002', 'ALE ALE', 'MNM', 'PCS', 1000, 850, 45, 192),
  ('MINUM011', 'TEH KOTAK', 'MNM', 'PCS', 4000, 3400, 107, 176),
  ('SEMB032', 'SUKSES ISI 2 GORENG', 'MKN', 'PCS', 4000, 3800, 111, 165),
  ('ABC007', 'TEH GELAS', 'MNM', 'PCS', 1000, 950, 99, 140),
  ('RKK013', 'MAGNUM BINTANG', 'RKK', 'BKS', 25000, 23500, 12, 126),
  ('MINUM001', 'TEH RIO', 'MNM', 'PCS', 1000, 850, 48, 120),
  ('MNM000114', 'SIERRA 220 ML', 'MNM', 'PCS', 1000, 800, 27, 120),
  ('MINUM003', 'MONTEA', 'MNM', 'PCS', 1000, 950, 46, 120),
  ('RKK0002', 'JARUM COKLAT', 'RKK', 'BKS', 17500, 16500, 77, 116),
  ('SEMB007', 'INDOMIE GORENG', 'MKN', 'PCS', 3500, 3100, 26, 93),
  ('SNACK015', 'NABATI 2000', 'MKN', 'PCS', 2000, 1800, 26, 74),
  ('AQV003', 'AQUVIVA 250ML', 'MNM', 'PCS', 1000, 800, 88, 72),
  ('MINUM050', 'OKKY JELLY', 'MNM', 'PCS', 1000, 950, 57, 60),
  ('FB001', 'KAPAL API SPECIAL MIX', 'MNM', 'RCG', 18000, 17500, 100, 56),
  ('DET007', 'MAMA LIME 1000', 'DET', 'PCS', 1000, 800, 82, 50),
  ('RKK023', 'SAMSOE KRETEK', 'RKK', 'BKS', 21000, 20000, 46, 49),
  ('MINUM020', 'FLORIDINA', 'MNM', 'PCS', 3000, 2750, 113, 48),
  ('SEMB008', 'INDOMIE RENDANG', 'MKN', 'PCS', 3500, 3100, 73, 43)
) as v (code, name, category, unit, retail_price, wholesale_price, stock, ipos_sold_total)
join categories c on c.code = v.category
on conflict (code) do nothing;
