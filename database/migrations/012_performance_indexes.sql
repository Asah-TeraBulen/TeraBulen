-- Indeks tambahan untuk jalur ekspirasi, pelepasan stok, dan pembaruan notifikasi.
create index if not exists orders_awaiting_due on orders (pay_before) where status = 'awaiting_payment';
create index if not exists order_items_product on order_items (product_id);
create index if not exists notifications_order on notifications (order_id);
