insert into store (
  id, name, tagline, address, lat, lng, whatsapp, opening_hours, qris_image_url, qris_merchant_name
) values (
  1,
  'Grosir Tera Bulen',
  'Grosir Sembako & Kebutuhan Warung Terlengkap di Cibiru',
  'Samping Cluster, Jl. Manisi No.40, Pasir Biru, Kec. Cibiru, Kota Bandung 40615',
  -6.929800,
  107.717500,
  '6281234567890',
  '[
    {"day": 0, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 1, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 2, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 3, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 4, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 5, "open": "07:00", "close": "18:00", "closed": false},
    {"day": 6, "open": "07:00", "close": "18:00", "closed": false}
  ]'::jsonb,
  null,
  'Grosir Tera Bulen'
)
on conflict (id) do update set
  name = excluded.name,
  tagline = excluded.tagline,
  address = excluded.address,
  opening_hours = excluded.opening_hours;

insert into categories (code, name) values
  ('CAM', 'Sembako & Kebutuhan Pokok'),
  ('DET', 'Sabun & Kebutuhan Rumah Tangga'),
  ('MKN', 'Makanan & Mie Instan'),
  ('MNM', 'Minuman & Kopi Sachet'),
  ('RKK', 'Rokok')
on conflict (code) do update set
  name = excluded.name;

-- Produk dari katalog IPOS. Produk tanpa berkas di database/seeds/product-images/ (RKKECER01, JJN001, JJN003) disisipkan nonaktif.
-- Memakai on conflict (code) do nothing agar stok, harga, nama, dan status aktif produksi tidak tertimpa saat seed diulang.
insert into products (
  code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock, ipos_sold_total, is_active
) values
  ('SEMB027', 'INDOMIE AB', 'INDOMIE AB', (select id from categories where code = 'MKN'), 'PCS', 3000, 2700, 11, 612, true),
  ('MINUM54', 'TEH PUCUK', 'TEH PUCUK', (select id from categories where code = 'MNM'), 'PCS', 3000, 2750, 8, 568, true),
  ('MINUM0207', 'LE MINERALE 600ml', 'LE MINERALE 600ml', (select id from categories where code = 'MNM'), 'PCS', 2500, 2000, 117, 449, true),
  ('MAD002', 'TEPUNG GATOT KACA', 'TEPUNG GATOT KACA', (select id from categories where code = 'CAM'), 'PCS', 11000, 10500, 39, 310, true),
  ('AMG001', 'MINYAK AMAGO 250 ML', 'MINYAK AMAGO 250 ML', (select id from categories where code = 'CAM'), 'PCS', 7000, 6500, 15, 308, true),
  ('OT011', 'TANGGO 110GR', 'TANGGO 110GR', (select id from categories where code = 'MKN'), 'PCS', 5000, 4800, 96, 300, true),
  ('RKKECER01', 'ROKO ECER FILTER', 'ROKO ECER FILTER', (select id from categories where code = 'RKK'), 'PCS', 2000, 1600, 85, 213, false),
  ('MINUM002', 'ALE ALE', 'ALE ALE', (select id from categories where code = 'MNM'), 'PCS', 1000, 850, 45, 192, true),
  ('MINUM011', 'TEH KOTAK', 'TEH KOTAK', (select id from categories where code = 'MNM'), 'PCS', 4000, 3400, 107, 176, true),
  ('SEMB032', 'SUKSES ISI 2 GORENG', 'SUKSES ISI 2 GORENG', (select id from categories where code = 'MKN'), 'PCS', 4000, 3800, 111, 165, true),
  ('ABC007', 'TEH GELAS', 'TEH GELAS', (select id from categories where code = 'MNM'), 'PCS', 1000, 950, 99, 140, true),
  ('JJN001', 'ECER 1000', 'ECER 1000', (select id from categories where code = 'MKN'), 'PCS', 1000, 950, 99, 131, false),
  ('RKK013', 'MAGNUM BINTANG', 'MAGNUM BINTANG', (select id from categories where code = 'RKK'), 'BKS', 25000, 23500, 12, 126, true),
  ('MINUM001', 'TEH RIO', 'TEH RIO', (select id from categories where code = 'MNM'), 'PCS', 1000, 850, 48, 120, true),
  ('MNM000114', 'SIERRA 220 ML', 'SIERRA 220 ML', (select id from categories where code = 'MNM'), 'PCS', 1000, 800, 27, 120, true),
  ('MINUM003', 'MONTEA', 'MONTEA', (select id from categories where code = 'MNM'), 'PCS', 1000, 950, 46, 120, true),
  ('RKK0002', 'JARUM COKLAT', 'JARUM COKLAT', (select id from categories where code = 'RKK'), 'BKS', 17500, 16500, 77, 116, true),
  ('SEMB007', 'INDOMIE GORENG', 'INDOMIE GORENG', (select id from categories where code = 'MKN'), 'PCS', 3500, 3100, 26, 93, true),
  ('JJN003', 'ECER 2000', 'ECER 2000', (select id from categories where code = 'MKN'), 'PCS', 2000, 1900, 112, 80, false),
  ('RKK00290', 'APEL D76', 'APEL D76', (select id from categories where code = 'RKK'), 'BKS', 15500, 14500, 54, 78, true),
  ('RKK06630', 'INTRA LINE', 'INTRA LINE', (select id from categories where code = 'RKK'), 'BKS', 10500, 10000, 62, 78, true),
  ('SNACK015', 'NABATI 2000', 'NABATI 2000', (select id from categories where code = 'MKN'), 'PCS', 2000, 1800, 26, 74, true),
  ('AQV003', 'AQUVIVA 250ML', 'AQUVIVA 250ML', (select id from categories where code = 'MNM'), 'PCS', 1000, 800, 88, 72, true),
  ('MINUM030', 'GOLDA', 'GOLDA', (select id from categories where code = 'MNM'), 'PCS', 4000, 3600, 84, 61, true),
  ('DET016', 'LIQUID', 'LIQUID', (select id from categories where code = 'DET'), 'RCG', 5500, 5000, 45, 60, true),
  ('MINUM050', 'OKKY JELLY', 'OKKY JELLY', (select id from categories where code = 'MNM'), 'PCS', 1000, 950, 57, 60, true),
  ('FB001', 'KAPAL API SPECIAL MIX', 'KAPAL API SPECIAL MIX', (select id from categories where code = 'MNM'), 'RCG', 18000, 17500, 100, 56, true),
  ('DET007', 'MAMA LIME 1000', 'MAMA LIME 1000', (select id from categories where code = 'DET'), 'PCS', 1000, 800, 82, 50, true),
  ('RKK023', 'SAMSOE KRETEK', 'SAMSOE KRETEK', (select id from categories where code = 'RKK'), 'BKS', 21000, 20000, 46, 49, true),
  ('MINUM020', 'FLORIDINA', 'FLORIDINA', (select id from categories where code = 'MNM'), 'PCS', 3000, 2750, 113, 48, true),
  ('SEMB008', 'INDOMIE RENDANG', 'INDOMIE RENDANG', (select id from categories where code = 'MKN'), 'PCS', 3500, 3100, 73, 43, true),
  ('DET001', 'EKONOMI 2000', 'EKONOMI 2000', (select id from categories where code = 'DET'), 'PCS', 2000, 1800, 15, 43, true)
on conflict (code) do nothing;