-- Run in Supabase SQL Editor
-- Biletçi + Check-in sistemi: personel hesapları, satışta alınan ödeme (nakit/kart),
-- binişte tahsil edilen kalan tutar ve check-in kaydı.
-- Tekrar çalıştırılabilir. Kurulum: docs/BILETCI_CHECKIN_KURULUM.md

create extension if not exists pgcrypto;

-- Personel: biletçiler (/biletci) ve check-in görevlileri (/checkin).
-- Hesaplar admin panelinden (Personel sayfası) açılır; şifre bcrypt ile saklanır.
create table if not exists public.staff_users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  role text not null check (role in ('ticketer', 'checkin')),
  name text not null,
  email text not null unique,
  password_hash text not null,
  password_changed_at timestamptz not null default now(),
  is_active boolean not null default true,
  last_login_at timestamptz
);

comment on table public.staff_users is 'Biletçi (ticketer) ve check-in (checkin) personeli. E-posta küçük harfle saklanır.';

-- Rezervasyon: kimin sattığı ve satışta alınan para.
alter table public.bookings
  add column if not exists agent_id uuid references public.staff_users(id) on delete set null,
  add column if not exists agent_name text,
  add column if not exists agent_email text,
  add column if not exists payment_cash numeric not null default 0,
  add column if not exists payment_card numeric not null default 0;

comment on column public.bookings.agent_name is 'Bileti kesen biletçinin adı (hesap silinse de raporda kalır).';
comment on column public.bookings.payment_cash is 'Biletçi satışında alınan nakit.';
comment on column public.bookings.payment_card is 'Biletçi satışında kredi kartıyla alınan tutar.';

-- Check-in: binişte tahsil edilen kalan tutar ve okutma kaydı.
alter table public.bookings
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_in_by text,
  add column if not exists balance_collected_cash numeric not null default 0,
  add column if not exists balance_collected_card numeric not null default 0,
  add column if not exists balance_collected_at timestamptz,
  add column if not exists balance_collected_by text;

comment on column public.bookings.balance_collected_cash is 'Check-in sırasında nakit tahsil edilen kalan tutar.';
comment on column public.bookings.balance_collected_card is 'Check-in sırasında kartla tahsil edilen kalan tutar.';

create index if not exists bookings_agent_id_idx on public.bookings (agent_id);
create index if not exists bookings_date_idx on public.bookings (date);
create index if not exists bookings_created_at_idx on public.bookings (created_at);

-- Tablolara yalnızca sunucu (service role) erişir.
alter table public.staff_users enable row level security;
