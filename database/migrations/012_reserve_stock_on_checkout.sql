-- PERINGATAN: Migrasi ini TIDAK idempotent, jangan jalankan dua kali.
-- Sejak 012 stok ditahan saat checkout. Pesanan yang masih terbuka sebelum perubahan ini
-- belum dipotong stoknya, jadi dipotong sekali di sini. Jalankan sekali, tepat saat API baru dideploy.
-- Bila stok sudah tidak cukup untuk pesanan terbuka, migrasi berhenti: pemilik menolak atau
-- menyelesaikan pesanan itu dulu (setelah 012, verifikasi tidak lagi memeriksa stok).
do $$
declare short text;
begin
  select string_agg(format('%s (butuh %s, stok %s)', p.name, r.qty, p.stock), ', ') into short
  from (
    select i.product_id, sum(i.qty)::int as qty
    from order_items i join orders o on o.id = i.order_id
    where o.status in ('awaiting_payment', 'awaiting_verification')
    group by i.product_id
  ) r join products p on p.id = r.product_id
  where p.stock < r.qty;
  if short is not null then
    raise exception 'Stok tidak cukup untuk pesanan yang masih terbuka: %', short;
  end if;
end $$;

update products p
set stock = p.stock - r.qty, updated_at = now()
from (
  select i.product_id, sum(i.qty)::int as qty
  from order_items i join orders o on o.id = i.order_id
  where o.status in ('awaiting_payment', 'awaiting_verification')
  group by i.product_id
) r
where r.product_id = p.id;
