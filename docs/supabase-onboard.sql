-- Run in Supabase SQL Editor (tek seferde, baştan sona). Tekrar çalıştırılabilir.
-- Poseidon Onboard — dijital yolcu portalı (/onboard): ayarlar, güne özel program değişiklikleri,
-- duyurular, concierge talepleri, müşteri değerlendirmeleri ve kullanım sayaçları.
-- QR menü tabloları (docs/supabase-qr-menu.sql) ayrıca gereklidir. Kurulum: docs/ONBOARD_KURULUM.md
--
-- Tüm tablolara yalnızca sunucu (service role) erişir. RLS açık ve politika YOK.

create extension if not exists pgcrypto;

-- ── Ayarlar (tek satır) ────────────────────────────────────────────────────────
-- Boş (null) alan = koddaki varsayılan kullanılır (ör. standart program Sanity'deki turdan gelir).
create table if not exists public.onboard_settings (
  id integer primary key default 1 check (id = 1),
  standard_program jsonb,
  phase_content jsonb,
  promos jsonb,
  guide jsonb,
  wifi jsonb,
  links jsonb,
  concierge jsonb,
  emergency jsonb,
  vessel_map jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);
-- Sonradan eklenen ayarlar (dosya daha önce çalıştırıldıysa da eklenir).
alter table public.onboard_settings add column if not exists vessel_map jsonb;

-- ── Güne özel program (hava, gecikme, rota değişikliği) ─────────────────────────
-- O günün satırı yoksa standart program geçerlidir; ertesi gün kendiliğinden standarda dönülür.
create table if not exists public.onboard_day_programs (
  day date primary key,
  delay_min integer not null default 0 check (delay_min between -180 and 600),
  stops jsonb,
  lunch jsonb,
  route_note jsonb,
  cancelled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by text
);

-- ── Duyurular ──────────────────────────────────────────────────────────────────
create table if not exists public.onboard_announcements (
  id uuid primary key default gen_random_uuid(),
  text_tr text not null check (char_length(text_tr) between 1 and 400),
  text_en text check (text_en is null or char_length(text_en) <= 400),
  level text not null default 'info' check (level in ('info', 'warning')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by text
);
create index if not exists onboard_announcements_ends_idx on public.onboard_announcements (ends_at);

-- ── Concierge talepleri ────────────────────────────────────────────────────────
create table if not exists public.onboard_concierge_requests (
  id uuid primary key default gen_random_uuid(),
  client_key text unique,
  access_token text not null,
  service text not null check (service in ('waiter', 'clean', 'napkins', 'glasses', 'help')),
  note text check (note is null or char_length(note) <= 300),
  location_id uuid,
  location_code text not null,
  location_section text not null,
  location_deck text,
  location_kind text not null,
  location_label text not null,
  locale text not null default 'tr',
  status text not null default 'new' check (status in ('new', 'accepted', 'in_progress', 'done', 'cancelled')),
  accepted_at timestamptz,
  accepted_by text,
  started_at timestamptz,
  done_at timestamptz,
  done_by text,
  cancelled_at timestamptz,
  cancelled_by text,
  business_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists onboard_concierge_status_idx on public.onboard_concierge_requests (status);
create index if not exists onboard_concierge_day_idx on public.onboard_concierge_requests (business_date);
create index if not exists onboard_concierge_loc_idx on public.onboard_concierge_requests (location_code, service, created_at desc);
-- Aynı konumdan aynı hizmet için aynı anda tek açık talep (çift dokunma / tekrar tekrar gönderme).
create unique index if not exists onboard_concierge_one_open
  on public.onboard_concierge_requests (location_code, service)
  where status in ('new', 'accepted', 'in_progress');

-- ── Değerlendirmeler ───────────────────────────────────────────────────────────
create table if not exists public.onboard_feedback (
  id uuid primary key default gen_random_uuid(),
  client_key text unique,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1000),
  location_code text,
  location_section text,
  location_label text,
  locale text not null default 'tr',
  business_date date not null,
  created_at timestamptz not null default now()
);
create index if not exists onboard_feedback_day_idx on public.onboard_feedback (business_date);

-- ── Kullanım sayaçları (kişisel veri yok; gün + olay adı + sayı) ────────────────
create table if not exists public.onboard_stats_daily (
  day date not null,
  metric text not null check (char_length(metric) <= 60),
  count bigint not null default 0,
  primary key (day, metric)
);

create or replace function public.onboard_track(p_day date, p_metrics text[]) returns void
language sql security definer set search_path = public as $$
  insert into public.onboard_stats_daily (day, metric, count)
  select p_day, m, count(*) from unnest(p_metrics) as m group by m
  on conflict (day, metric) do update set count = public.onboard_stats_daily.count + excluded.count;
$$;

-- ── Tetikleyiciler ─────────────────────────────────────────────────────────────
create or replace function public.onboard_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists onboard_concierge_touch on public.onboard_concierge_requests;
create trigger onboard_concierge_touch before update on public.onboard_concierge_requests
  for each row execute function public.onboard_touch_updated_at();

-- ── Erişim: yalnızca sunucu ─────────────────────────────────────────────────────
alter table public.onboard_settings enable row level security;
alter table public.onboard_day_programs enable row level security;
alter table public.onboard_announcements enable row level security;
alter table public.onboard_concierge_requests enable row level security;
alter table public.onboard_feedback enable row level security;
alter table public.onboard_stats_daily enable row level security;

revoke all on public.onboard_settings, public.onboard_day_programs, public.onboard_announcements,
  public.onboard_concierge_requests, public.onboard_feedback, public.onboard_stats_daily from anon, authenticated;
revoke all on function public.onboard_track(date, text[]) from public, anon, authenticated;
grant execute on function public.onboard_track(date, text[]) to service_role;

-- Supabase API'sinin (PostgREST) yeni tabloları hemen görmesi için şema önbelleğini yenile.
notify pgrst, 'reload schema';

-- Kontrol: onboard_tablo_sayisi = 6 ve qr_tablo_sayisi = 7 görünmeli.
select
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name like 'onboard\_%') as onboard_tablo_sayisi,
  (select count(*) from information_schema.tables where table_schema = 'public' and table_name like 'qr\_%') as qr_tablo_sayisi;
