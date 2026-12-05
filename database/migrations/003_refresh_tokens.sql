create table refresh_tokens (
  id                  bigint generated always as identity primary key,
  user_id             bigint not null references users (id) on delete cascade,
  family              uuid not null,
  token_hash          text not null unique,
  session_expires_at  timestamptz not null,
  revoked_at          timestamptz,             -- diisi saat diputar, keluar, atau family dicabut
  created_at          timestamptz not null default now()
);
create index refresh_tokens_family on refresh_tokens (family);

alter table refresh_tokens enable row level security;
