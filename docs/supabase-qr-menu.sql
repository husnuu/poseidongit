-- Run in Supabase SQL Editor (tek seferde, baştan sona).
-- QR menü sipariş sistemi: konumlar (QR kodlar), siparişler, ödeme denemeleri, durum geçmişi,
-- stok kapatma ve genel ayarlar. Kurulum ve kullanım: docs/QR_MENU_KURULUM.md
--
-- Tüm tablolara yalnızca sunucu (service role) erişir. RLS açık ve politika YOK:
-- tarayıcıdaki anon anahtarla bu tablolar okunamaz / yazılamaz.

create extension if not exists pgcrypto;

-- ── Personel rolleri: bar, mutfak, servis ───────────────────────────────────────
-- staff_users normalde docs/supabase-biletci-checkin.sql ile oluşturulur (biletçi + check-in).
-- O dosya henüz çalıştırılmadıysa tablo burada aynı yapıyla açılır; sonra o dosya çalıştırılınca
-- tabloya dokunmaz, yalnızca rezervasyon kolonlarını ekler.
create table if not exists public.staff_users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  role text not null,
  name text not null,
  email text not null unique,
  password_hash text not null,
  password_changed_at timestamptz not null default now(),
  is_active boolean not null default true,
  last_login_at timestamptz
);
alter table public.staff_users enable row level security;
alter table public.staff_users drop constraint if exists staff_users_role_check;
alter table public.staff_users
  add constraint staff_users_role_check check (role in ('ticketer', 'checkin', 'bar', 'kitchen', 'service'));

-- ── Konumlar (her birine kalıcı bir QR kod) ────────────────────────────────────
create table if not exists public.qr_locations (
  id uuid primary key default gen_random_uuid(),
  -- QR'daki adres: /q/<code>. Ad değişse de code değişmez; basılı QR geçerli kalır.
  code text not null unique check (code ~ '^[a-z0-9]{6,16}$'),
  section text not null,                 -- Bölüm / sınıf: First Class, Premium, Eco, Üçüncü Kat …
  deck text,                             -- Kat: 1. Kat, 2. Kat, 3. Kat (raporlar için)
  kind text not null default 'diger',    -- yatak | loca | masa | sezlong | gunes_yatagi | sancak | iskele | diger
  label text not null,                   -- Yatak 01, Loca 02 …
  is_active boolean not null default true,
  ordering_enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists qr_locations_section_idx on public.qr_locations (section, sort_order);

-- ── Genel ayarlar (tek satır) ───────────────────────────────────────────────────
create table if not exists public.qr_menu_settings (
  id integer primary key default 1 check (id = 1),
  ordering_enabled boolean not null default true,
  closed_message text,
  -- Kategori → hazırlama istasyonu: {"tatlilar": "kitchen", "kokteyller": "bar", …}
  station_map jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.qr_menu_settings (id) values (1) on conflict (id) do nothing;

-- ── Anlık stok kapatma (Sanity'deki "Stokta var" alanından bağımsız, personel kullanır) ──
create table if not exists public.qr_menu_stock (
  item_id text primary key,              -- Sanity menuItem _id
  sold_out boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by text
);

-- ── Siparişler ──────────────────────────────────────────────────────────────────
-- Sipariş numarası yalnızca ödeme onaylanınca verilir (yarım kalan ödemeler numara harcamaz).
create sequence if not exists public.qr_order_no_seq start with 1001;

create table if not exists public.qr_orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint unique,
  -- Müşteri tarayıcısının ürettiği anahtar: aynı istek iki kez gelirse ikinci sipariş açılmaz.
  client_key text unique,
  -- Sipariş takip bağlantısındaki gizli anahtar (/q/<code>/takip/<id>?k=…).
  access_token text not null,
  location_id uuid references public.qr_locations (id) on delete set null,
  -- Konumun sipariş anındaki hali (konum sonradan değişse de sipariş kaydı bozulmaz).
  location_code text not null,
  location_section text not null,
  location_deck text,
  location_kind text,
  location_label text not null,
  locale text not null default 'tr',
  note text,
  item_count integer not null default 0,
  total_amount numeric(12, 2) not null check (total_amount > 0),
  currency text not null default 'TRY',
  -- awaiting_payment: ödeme bekleniyor (personel GÖRMEZ) → new → preparing → ready → delivered | cancelled
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'new', 'preparing', 'ready', 'delivered', 'cancelled')),
  -- unverified: banka "onaylandı" dedi ama yanıt imzası doğrulanamadı → yönetici kontrol eder.
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'unverified')),
  refund_status text not null default 'none'
    check (refund_status in ('none', 'pending', 'refunded', 'failed')),
  payment_oid text,
  paid_at timestamptz,
  business_date date,                    -- Ödeme günü (İstanbul) — raporlar
  auth_code text,
  host_ref_num text,
  trans_id text,
  payment_error text,
  bar_started_at timestamptz,
  kitchen_started_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  refund_amount numeric(12, 2),
  refund_method text,                    -- bank | cash | other
  refund_note text,
  refund_error text,
  refunded_at timestamptz,
  refunded_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists qr_orders_active_idx on public.qr_orders (status, payment_status);
create index if not exists qr_orders_business_date_idx on public.qr_orders (business_date);
create index if not exists qr_orders_paid_at_idx on public.qr_orders (paid_at desc);
create index if not exists qr_orders_location_idx on public.qr_orders (location_id);

create table if not exists public.qr_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.qr_orders (id) on delete cascade,
  item_id text not null,                 -- Sanity menuItem _id
  title text not null,                   -- Türkçe ad (bar / mutfak ekranı)
  title_display text,                    -- Müşterinin dilindeki ad
  category text not null,
  station text not null check (station in ('bar', 'kitchen')),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  qty integer not null check (qty > 0 and qty <= 50),
  line_total numeric(12, 2) not null,
  note text,
  ready_at timestamptz,
  ready_by text,
  created_at timestamptz not null default now()
);
create index if not exists qr_order_items_order_idx on public.qr_order_items (order_id);

-- Her ödeme denemesi ayrı bir banka sipariş numarası (oid) alır.
create table if not exists public.qr_order_payments (
  oid text primary key,
  order_id uuid not null references public.qr_orders (id) on delete cascade,
  amount numeric(12, 2) not null,
  -- duplicate: sipariş başka bir denemeyle zaten ödenmişti → bu tutar iade edilmeli.
  status text not null default 'started'
    check (status in ('started', 'approved', 'failed', 'unverified', 'duplicate', 'refunded')),
  error text,
  auth_code text,
  host_ref_num text,
  trans_id text,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists qr_order_payments_order_idx on public.qr_order_payments (order_id);
create index if not exists qr_order_payments_status_idx on public.qr_order_payments (status);

-- Kim, ne zaman, neyi değiştirdi.
create table if not exists public.qr_order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.qr_orders (id) on delete cascade,
  created_at timestamptz not null default now(),
  action text not null,
  from_status text,
  to_status text,
  detail text,
  actor_type text not null default 'system',   -- system | customer | staff | admin
  actor_id text,
  actor_name text,
  actor_role text
);
create index if not exists qr_order_events_order_idx on public.qr_order_events (order_id, created_at);

-- ── Tetikleyiciler ──────────────────────────────────────────────────────────────
create or replace function public.qr_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Ödeme onaylandığı anda sipariş numarası ver (aynı işlem içinde, çakışmasız).
create or replace function public.qr_orders_before_write() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if new.payment_status = 'paid' and new.order_no is null then
    new.order_no := nextval('public.qr_order_no_seq');
  end if;
  return new;
end $$;

drop trigger if exists qr_orders_before_write on public.qr_orders;
create trigger qr_orders_before_write before insert or update on public.qr_orders
  for each row execute function public.qr_orders_before_write();

drop trigger if exists qr_locations_touch on public.qr_locations;
create trigger qr_locations_touch before update on public.qr_locations
  for each row execute function public.qr_touch_updated_at();

drop trigger if exists qr_order_payments_touch on public.qr_order_payments;
create trigger qr_order_payments_touch before update on public.qr_order_payments
  for each row execute function public.qr_touch_updated_at();

-- ── Erişim: yalnızca sunucu ─────────────────────────────────────────────────────
alter table public.qr_locations enable row level security;
alter table public.qr_menu_settings enable row level security;
alter table public.qr_menu_stock enable row level security;
alter table public.qr_orders enable row level security;
alter table public.qr_order_items enable row level security;
alter table public.qr_order_payments enable row level security;
alter table public.qr_order_events enable row level security;

revoke all on public.qr_locations, public.qr_menu_settings, public.qr_menu_stock, public.qr_orders,
  public.qr_order_items, public.qr_order_payments, public.qr_order_events from anon, authenticated;
revoke all on sequence public.qr_order_no_seq from anon, authenticated;

-- Supabase API'sinin (PostgREST) yeni tabloları hemen görmesi için şema önbelleğini yenile.
notify pgrst, 'reload schema';

-- Kontrol: aşağıdaki sonuçta qr_tablo_sayisi = 7 ve personel_tablosu = true görünmeli.
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name like 'qr\_%') as qr_tablo_sayisi,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'staff_users') as personel_tablosu;
