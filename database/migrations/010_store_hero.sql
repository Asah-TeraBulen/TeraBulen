-- Gambar hero beranda disimpan di Supabase Storage (bucket produk); null = hero tampil tanpa gambar.
alter table store add column if not exists hero_image_url text;
