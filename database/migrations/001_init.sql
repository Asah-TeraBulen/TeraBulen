-- Skema MVP Grosir Tera Bulen. Nama kolom mengikuti field di docs/api/api-contract.json.
-- Uang: integer rupiah. Waktu: timestamptz.

create table store (
  id                  smallint primary key default 1 check (id = 1), -- satu baris saja
  name                text not null,
  tagline             text,
  address             text not null,
  lat                 double precision not null,
  lng                 double precision not null,
  whatsapp            text not null,          -- format 62xxxx
  opening_hours       jsonb not null,         -- [{day 0..6, open "HH:MM", close "HH:MM", closed}]
  qris_image_url      text,
  qris_merchant_name  text
);

create table users (
  id             bigint generated always as identity primary key,
  name           text not null,
  shop_name      text,
  phone          text not null unique,        -- format 62xxxx
  password_hash  text not null,
  role           text not null default 'customer' check (role in ('customer', 'owner')),
  price_tier     text not null default 'retail' check (price_tier in ('retail', 'wholesale')),
  avatar_url     text,
  created_at     timestamptz not null default now()
);

create table wholesale_applications (
  id                 bigint generated always as identity primary key,
  user_id            bigint not null references users (id) on delete cascade,
  shop_name          text not null,
  shop_address       text,
  note               text,
  status             text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_message  text,
  submitted_at       timestamptz not null default now(),
  decided_at         timestamptz
);
create unique index wholesale_one_pending_per_user on wholesale_applications (user_id) where status = 'pending';

create table categories (
  id    bigint generated always as identity primary key,
  code  text not null unique,                 -- kode_jenis IPOS
  name  text not null
);

create table products (
  id                   bigint generated always as identity primary key,
  code                 text not null unique,  -- kode_item IPOS
  name                 text not null,
  ipos_name            text not null,
  category_id          bigint not null references categories (id),
  unit                 text not null check (unit in ('PCS', 'BKS', 'RCG')),
  retail_price         integer not null check (retail_price >= 0),
  wholesale_price      integer not null check (wholesale_price >= 0),
  stock                integer not null check (stock >= 0),
  low_stock_threshold  integer not null default 10 check (low_stock_threshold >= 0),
  image_url            text,
  is_active            boolean not null default true,
  ipos_sold_total      integer not null default 0, -- total_terjual_historis, untuk top products
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index products_category on products (category_id);

create table orders (
  id                bigint generated always as identity primary key,
  code              text not null unique,
  user_id           bigint not null references users (id),
  status            text not null check (status in ('awaiting_payment', 'awaiting_verification', 'payment_rejected',
                      'processing', 'out_for_delivery', 'ready_for_pickup', 'completed', 'expired')),
  fulfillment       text not null check (fulfillment in ('delivery', 'pickup')),
  price_tier        text not null check (price_tier in ('retail', 'wholesale')),
  subtotal          integer not null check (subtotal >= 0),
  shipping_fee      integer not null check (shipping_fee >= 0),
  total             integer not null check (total >= 0),
  recipient_name    text not null,
  recipient_phone   text not null,
  note              text,
  delivery_address  text,
  delivery_lat      double precision,
  delivery_lng      double precision,
  distance_km       numeric(5, 2),
  pay_before        timestamptz,
  created_at        timestamptz not null default now(),
  check (fulfillment = 'pickup' or (delivery_lat is not null and delivery_lng is not null))
);
create index orders_user on orders (user_id, created_at desc);
create index orders_status on orders (status);

-- Salinan nama/harga saat pesan, supaya pesanan lama tidak berubah saat produk diedit.
create table order_items (
  order_id    bigint not null references orders (id) on delete cascade,
  product_id  bigint not null references products (id),
  code        text not null,
  name        text not null,
  unit        text not null,
  price       integer not null check (price >= 0),
  qty         integer not null check (qty > 0),
  subtotal    integer not null check (subtotal >= 0),
  primary key (order_id, product_id)
);

create table payment_proofs (
  id           bigint generated always as identity primary key,
  order_id     bigint not null references orders (id) on delete cascade,
  image_path   text not null,                 -- path di Supabase Storage (bucket privat)
  uploaded_at  timestamptz not null default now()
);
create index payment_proofs_order on payment_proofs (order_id, uploaded_at desc);

-- Riwayat status: sumber timeline dan rejection di respons Order.
create table order_events (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references orders (id) on delete cascade,
  status      text not null,
  reason      text check (reason in ('amount_mismatch', 'unreadable', 'not_received', 'insufficient_stock', 'other')),
  message     text,
  created_at  timestamptz not null default now()
);
create index order_events_order on order_events (order_id, created_at);

create table notifications (
  id              bigint generated always as identity primary key,
  type            text not null check (type in ('new_order', 'wholesale_application')),
  order_id        bigint references orders (id) on delete cascade,
  application_id  bigint references wholesale_applications (id) on delete cascade,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);
create index notifications_unread on notifications (created_at desc) where read_at is null;

create table chat_messages (
  id          bigint generated always as identity primary key,
  user_id     bigint not null references users (id) on delete cascade,
  role        text not null check (role in ('user', 'bot')),
  intent      text check (intent in ('greeting', 'product_info', 'order_parse', 'out_of_scope')),
  text        text not null,
  payload     jsonb,                          -- products / parsed_order yang sudah divalidasi
  created_at  timestamptz not null default now()
);
create index chat_messages_user on chat_messages (user_id, created_at desc);

-- Supabase membuka skema public lewat Data API (anon key). Semua akses data lewat apps/api
-- (koneksi pemilik tabel, tidak terkena RLS), jadi RLS dinyalakan tanpa policy = Data API tertutup.
alter table store enable row level security;
alter table users enable row level security;
alter table wholesale_applications enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table payment_proofs enable row level security;
alter table order_events enable row level security;
alter table notifications enable row level security;
alter table chat_messages enable row level security;
