-- ============================================================================
-- HANYA UNTUK DATABASE LOKAL/DEMO, MENIMPA STOK!
-- Jangan jalankan file ini di database produksi/Supabase yang memiliki pesanan aktif.
-- ============================================================================

update products as p set stock = v.stock, updated_at = now()
from (values
  ('SEMB027', 11),
  ('MINUM54', 8),
  ('MINUM0207', 117),
  ('MAD002', 39),
  ('AMG001', 15),
  ('OT011', 96),
  ('RKKECER01', 85),
  ('MINUM002', 45),
  ('MINUM011', 107),
  ('SEMB032', 111),
  ('ABC007', 99),
  ('JJN001', 99),
  ('RKK013', 12),
  ('MINUM001', 48),
  ('MNM000114', 27),
  ('MINUM003', 46),
  ('RKK0002', 77),
  ('SEMB007', 26),
  ('JJN003', 112),
  ('RKK00290', 54),
  ('RKK06630', 62),
  ('SNACK015', 26),
  ('AQV003', 88),
  ('MINUM030', 84),
  ('DET016', 45),
  ('MINUM050', 57),
  ('FB001', 100),
  ('DET007', 82),
  ('RKK023', 46),
  ('MINUM020', 113),
  ('SEMB008', 73),
  ('DET001', 15)
) as v(code, stock)
where p.code = v.code;
