-- Pembeli boleh membatalkan pesanan selama belum membayar (awaiting_payment / payment_rejected).
alter table orders drop constraint orders_status_check;
alter table orders add constraint orders_status_check check (status in ('awaiting_payment', 'awaiting_verification', 'payment_rejected',
  'processing', 'out_for_delivery', 'ready_for_pickup', 'completed', 'expired', 'cancelled'));
