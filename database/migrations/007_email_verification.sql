-- Konfirmasi email: notifikasi dan login lewat email hanya untuk alamat yang terbukti milik pengguna.
alter table users add column if not exists email_verified_at timestamptz;

-- Satu email terkonfirmasi hanya untuk satu akun; email belum dikonfirmasi boleh sama.
create unique index if not exists users_email_verified_unique on users (email) where email_verified_at is not null;

create table if not exists email_verifications (
  id          bigint generated always as identity primary key,
  user_id     bigint not null references users (id) on delete cascade,
  email       text not null,                -- token hanya berlaku untuk alamat ini
  token_hash  text not null unique,         -- sha256 hex; token mentah tidak disimpan
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists email_verifications_user on email_verifications (user_id, created_at desc);

alter table email_verifications enable row level security;
