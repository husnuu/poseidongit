-- Run in Supabase SQL Editor (tek seferde, baştan sona). Tekrar çalıştırılabilir.
-- Misafir yorumları: tur sonrası e-posta ile değerlendirme daveti, misafir yorumları ve
-- fotoğrafları, yapay zekâ çevirileri ve Google puanının günlük güncellenmesi.
-- Kurulum: docs/YORUM_KURULUM.md
--
-- Tüm tablolara yalnızca sunucu (service role) erişir. RLS açık ve politika YOK.

create extension if not exists pgcrypto;

-- ── Ayarlar (tek satır) ────────────────────────────────────────────────────────
-- google_places: [{ "placeId": "...", "label": "...", "tourIds": ["<sanity tur _id>", ...] }]
create table if not exists public.review_settings (
  id integer primary key default 1 check (id = 1),
  requests_enabled boolean not null default true,
  auto_publish boolean not null default true,
  require_checkin boolean not null default false,
  google_places jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.review_settings (id) values (1) on conflict (id) do nothing;

-- ── Değerlendirme davetleri (rezervasyon başına bir tane) ───────────────────────
create table if not exists public.review_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null unique,
  token text not null unique check (char_length(token) between 24 and 64),
  tour_id text,
  tour_title text,
  tour_date date,
  customer_first_name text,
  customer_last_name text,
  customer_email text,
  locale text not null default 'tr' check (locale in ('tr', 'en', 'de', 'ru')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  sent_at timestamptz,
  opened_at timestamptz,
  error text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists review_requests_status_idx on public.review_requests (status);
create index if not exists review_requests_created_idx on public.review_requests (created_at desc);

-- ── Misafir yorumları ──────────────────────────────────────────────────────────
-- status: published (sitede) · pending (onay bekliyor) · hidden (yönetici gizledi) · private (yalnızca ekip görür)
-- photos: [{ "path": "...", "thumbPath": "...", "width": 1600, "height": 1200, "hidden": false }]
-- translations: { "en": "...", "de": "...", "ru": "...", "tr": "..." } (orijinal dil hariç)
create table if not exists public.guest_reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.review_requests (id) on delete set null,
  booking_id text unique,
  tour_id text,
  tour_title text,
  tour_date date,
  display_name text not null check (char_length(display_name) between 1 and 60),
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  locale text not null default 'tr',
  original_language text,
  translations jsonb not null default '{}'::jsonb,
  translated_at timestamptz,
  translation_error text,
  consent_public boolean not null default false,
  status text not null default 'private' check (status in ('published', 'pending', 'hidden', 'private')),
  photos jsonb not null default '[]'::jsonb,
  moderated_at timestamptz,
  moderated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists guest_reviews_tour_idx on public.guest_reviews (tour_id, status, created_at desc);
create index if not exists guest_reviews_created_idx on public.guest_reviews (created_at desc);

-- ── Google işletme puanları (her gün güncellenir) ───────────────────────────────
create table if not exists public.google_place_stats (
  place_id text primary key,
  name text,
  rating numeric(2, 1),
  review_count integer,
  maps_url text,
  fetched_at timestamptz,
  error text,
  updated_at timestamptz not null default now()
);

-- ── updated_at tetikleyicileri ─────────────────────────────────────────────────
create or replace function public.reviews_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists review_requests_touch on public.review_requests;
create trigger review_requests_touch before update on public.review_requests
  for each row execute function public.reviews_touch_updated_at();

drop trigger if exists guest_reviews_touch on public.guest_reviews;
create trigger guest_reviews_touch before update on public.guest_reviews
  for each row execute function public.reviews_touch_updated_at();

-- ── RLS: istemci erişimi kapalı (yalnızca service role) ─────────────────────────
alter table public.review_settings enable row level security;
alter table public.review_requests enable row level security;
alter table public.guest_reviews enable row level security;
alter table public.google_place_stats enable row level security;

-- ── Fotoğraf deposu ────────────────────────────────────────────────────────────
-- Herkese açık okunur (tur sayfasında gösterilir); yükleme yalnızca sunucudan yapılır.
-- Fotoğraflar yüklenirken yeniden kodlanır: konum (EXIF/GPS) bilgisi silinir.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', true, 5242880, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = true;

-- PostgREST şema önbelleğini yenile (yeni tablolar API'de hemen görünsün).
notify pgrst, 'reload schema';

-- Kurulum kontrolü: dört tablo ve fotoğraf deposu görünmeli.
select 'review_settings' as tablo, count(*) as satir from public.review_settings
union all select 'review_requests', count(*) from public.review_requests
union all select 'guest_reviews', count(*) from public.guest_reviews
union all select 'google_place_stats', count(*) from public.google_place_stats
union all select 'storage: review-photos', count(*) from storage.buckets where id = 'review-photos';
