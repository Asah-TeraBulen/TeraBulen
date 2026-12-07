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

-- Produk dari data/synthetic/katalog_produk_terabulen.csv.
insert into products (
  code, name, ipos_name, category_id, unit, retail_price, wholesale_price, stock, ipos_sold_total, image_url
) values
  ('SEMB027', 'INDOMIE AB', 'INDOMIE AB', (select id from categories where code = 'MKN'), 'PCS', 3000, 2700, 11, 612, '/products/SEMB027.webp'),
  ('MINUM54', 'TEH PUCUK', 'TEH PUCUK', (select id from categories where code = 'MNM'), 'PCS', 3000, 2750, 8, 568, '/products/MINUM54.webp'),
  ('MINUM0207', 'LE MINERALE 600ml', 'LE MINERALE 600ml', (select id from categories where code = 'MNM'), 'PCS', 2500, 2000, 117, 449, '/products/MINUM0207.webp'),
  ('MAD002', 'TEPUNG GATOT KACA', 'TEPUNG GATOT KACA', (select id from categories where code = 'CAM'), 'PCS', 11000, 10500, 39, 310, '/products/MAD002.webp'),
  ('AMG001', 'MINYAK AMAGO 250 ML', 'MINYAK AMAGO 250 ML', (select id from categories where code = 'CAM'), 'PCS', 7000, 6500, 15, 308, '/products/AMG001.webp'),
  ('OT011', 'TANGGO 110GR', 'TANGGO 110GR', (select id from categories where code = 'MKN'), 'PCS', 5000, 4800, 96, 300, '/products/OT011.webp'),
  ('RKKECER01', 'ROKO ECER FILTER', 'ROKO ECER FILTER', (select id from categories where code = 'RKK'), 'PCS', 2000, 1600, 85, 213, null),
  ('MINUM002', 'ALE ALE', 'ALE ALE', (select id from categories where code = 'MNM'), 'PCS', 1000, 850, 45, 192, '/products/MINUM002.webp'),
  ('MINUM011', 'TEH KOTAK', 'TEH KOTAK', (select id from categories where code = 'MNM'), 'PCS', 4000, 3400, 107, 176, '/products/MINUM011.webp'),
  ('SEMB032', 'SUKSES ISI 2 GORENG', 'SUKSES ISI 2 GORENG', (select id from categories where code = 'MKN'), 'PCS', 4000, 3800, 111, 165, '/products/SEMB032.webp'),
  ('ABC007', 'TEH GELAS', 'TEH GELAS', (select id from categories where code = 'MNM'), 'PCS', 1000, 950, 99, 140, '/products/ABC007.webp'),
  ('JJN001', 'ECER 1000', 'ECER 1000', (select id from categories where code = 'MKN'), 'PCS', 1000, 950, 99, 131, null),
  ('RKK013', 'MAGNUM BINTANG', 'MAGNUM BINTANG', (select id from categories where code = 'RKK'), 'BKS', 25000, 23500, 12, 126, '/products/RKK013.webp'),
  ('MINUM001', 'TEH RIO', 'TEH RIO', (select id from categories where code = 'MNM'), 'PCS', 1000, 850, 48, 120, '/products/MINUM001.webp'),
  ('MNM000114', 'SIERRA 220 ML', 'SIERRA 220 ML', (select id from categories where code = 'MNM'), 'PCS', 1000, 800, 27, 120, '/products/MNM000114.webp'),
  ('MINUM003', 'MONTEA', 'MONTEA', (select id from categories where code = 'MNM'), 'PCS', 1000, 950, 46, 120, '/products/MINUM003.webp'),
  ('RKK0002', 'JARUM COKLAT', 'JARUM COKLAT', (select id from categories where code = 'RKK'), 'BKS', 17500, 16500, 77, 116, '/products/RKK0002.webp'),
  ('SEMB007', 'INDOMIE GORENG', 'INDOMIE GORENG', (select id from categories where code = 'MKN'), 'PCS', 3500, 3100, 26, 93, '/products/SEMB007.webp'),
  ('JJN003', 'ECER 2000', 'ECER 2000', (select id from categories where code = 'MKN'), 'PCS', 2000, 1900, 112, 80, null),
  ('RKK00290', 'APEL D76', 'APEL D76', (select id from categories where code = 'RKK'), 'BKS', 15500, 14500, 54, 78, '/products/RKK00290.webp'),
  ('RKK06630', 'INTRA LINE', 'INTRA LINE', (select id from categories where code = 'RKK'), 'BKS', 10500, 10000, 62, 78, '/products/RKK06630.webp'),
  ('SNACK015', 'NABATI 2000', 'NABATI 2000', (select id from categories where code = 'MKN'), 'PCS', 2000, 1800, 26, 74, '/products/SNACK015.webp'),
  ('AQV003', 'AQUVIVA 250ML', 'AQUVIVA 250ML', (select id from categories where code = 'MNM'), 'PCS', 1000, 800, 88, 72, '/products/AQV003.webp'),
  ('MINUM030', 'GOLDA', 'GOLDA', (select id from categories where code = 'MNM'), 'PCS', 4000, 3600, 84, 61, '/products/MINUM030.webp'),
  ('DET016', 'LIQUID', 'LIQUID', (select id from categories where code = 'DET'), 'RCG', 5500, 5000, 45, 60, '/products/DET016.webp'),
  ('MINUM050', 'OKKY JELLY', 'OKKY JELLY', (select id from categories where code = 'MNM'), 'PCS', 1000, 950, 57, 60, '/products/MINUM050.webp'),
  ('FB001', 'KAPAL API SPECIAL MIX', 'KAPAL API SPECIAL MIX', (select id from categories where code = 'MNM'), 'RCG', 18000, 17500, 100, 56, '/products/FB001.webp'),
  ('DET007', 'MAMA LIME 1000', 'MAMA LIME 1000', (select id from categories where code = 'DET'), 'PCS', 1000, 800, 82, 50, '/products/DET007.webp'),
  ('RKK023', 'SAMSOE KRETEK', 'SAMSOE KRETEK', (select id from categories where code = 'RKK'), 'BKS', 21000, 20000, 46, 49, '/products/RKK023.webp'),
  ('MINUM020', 'FLORIDINA', 'FLORIDINA', (select id from categories where code = 'MNM'), 'PCS', 3000, 2750, 113, 48, '/products/MINUM020.webp'),
  ('SEMB008', 'INDOMIE RENDANG', 'INDOMIE RENDANG', (select id from categories where code = 'MKN'), 'PCS', 3500, 3100, 73, 43, '/products/SEMB008.webp'),
  ('DET001', 'EKONOMI 2000', 'EKONOMI 2000', (select id from categories where code = 'DET'), 'PCS', 2000, 1800, 15, 43, '/products/DET001.webp')
on conflict (code) do update set
  name = excluded.name,
  ipos_name = excluded.ipos_name,
  category_id = excluded.category_id,
  unit = excluded.unit,
  retail_price = excluded.retail_price,
  wholesale_price = excluded.wholesale_price,
  stock = excluded.stock,
  ipos_sold_total = excluded.ipos_sold_total,
  image_url = excluded.image_url;