-- Role untuk apps/api dengan hak minimum: hanya baca/tulis baris, tanpa superuser, tanpa BYPASSRLS, tanpa DDL.
-- Role ini NOLOGIN. Akun login untuk DATABASE_URL dibuat manual dengan kata sandinya sendiri (lihat docs/keamanan.md).
-- Migrasi tetap dijalankan dengan user postgres.
do $$
begin
  if not exists (select from pg_roles where rolname = 'terabulen_api') then
    create role terabulen_api nologin;
  end if;
end $$;

grant usage on schema public to terabulen_api;
grant select, insert, update, delete on all tables in schema public to terabulen_api;
grant usage, select on all sequences in schema public to terabulen_api;
-- Tabel dan sequence dari migrasi berikutnya (dibuat oleh postgres) otomatis ikut mendapat hak ini.
alter default privileges in schema public grant select, insert, update, delete on tables to terabulen_api;
alter default privileges in schema public grant usage, select on sequences to terabulen_api;

-- RLS aktif di semua tabel. Policy hanya untuk terabulen_api; role lain tetap tidak melihat baris apa pun.
-- Migrasi yang membuat tabel baru wajib menambahkan enable RLS + policy api_all yang sama.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    if not exists (select from pg_policies where schemaname = 'public' and tablename = t and policyname = 'api_all') then
      execute format('create policy api_all on public.%I for all to terabulen_api using (true) with check (true)', t);
    end if;
  end loop;
end $$;

-- Role bawaan Supabase untuk REST/anon key tidak dipakai aplikasi ini. Cabut semua haknya (hanya ada di Supabase).
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;
