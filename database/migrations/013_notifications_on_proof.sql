-- Notifikasi new_order kini hanya dibuat setelah pembeli mengunggah bukti bayar (awaiting_verification).
-- Tandai notifikasi lama yang masih berada di awaiting_payment sebagai sudah dibaca.
update notifications
set read_at = now()
where type = 'new_order'
  and read_at is null
  and order_id in (select id from orders where status = 'awaiting_payment');
