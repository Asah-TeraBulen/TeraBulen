-- Email pembeli, opsional, hanya untuk email status pesanan. Tidak unik karena bukan identitas login.
alter table users add column if not exists email text;
