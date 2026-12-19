-- Batas percobaan login gagal. Disimpan di database supaya berlaku untuk semua instance server (Vercel menjalankan banyak salinan fungsi).
create table if not exists login_attempts (
  key       text primary key,              -- 'pair:<ip>|<nomor/email>' atau 'account:<nomor/email>'
  count     int not null,
  reset_at  timestamptz not null
);

alter table login_attempts enable row level security;
