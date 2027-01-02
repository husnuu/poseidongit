-- Run in Supabase SQL Editor (tek seferde, baştan sona). Tekrar çalıştırılabilir.
-- Blog: yönetim panelinden (/admin/blog) yazılan yazılar, haftalık otomatik yazılar
-- ve yüklenen fotoğraflar. Kurulum: docs/BLOG_KURULUM.md
--
-- Tablolara yalnızca sunucu (service role) erişir. RLS açık ve politika YOK.

-- ── Yazılar ────────────────────────────────────────────────────────────────────
-- status: draft (taslak / yayından kaldırıldı) · published (sitede) · deleted (silindi)
--   Silinen yazının satırı durur: haftalık görev aynı konuyu yeniden yazmaz ve
--   site kodundaki hazır yazı geri gelmez.
-- cover: fotoğraf anahtarı (lib/blog/photos.ts ya da blog_photos.key)
-- locale_slugs: { "en": "...", "de": "...", "ru": "..." } (build sırasında üretilir, sonra değişmez)
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 90),
  title text not null check (char_length(title) between 1 and 200),
  excerpt text not null default '',
  body text not null default '' check (char_length(body) <= 60000),
  cover text,
  category text,
  tags text[] not null default '{}',
  meta_title text,
  meta_description text,
  author text not null default 'Hayati Hantal',
  status text not null default 'draft' check (status in ('draft', 'published', 'deleted')),
  origin text not null default 'panel' check (origin in ('panel', 'auto')),
  topic_key text unique,
  locale_slugs jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create index if not exists blog_posts_status_idx on public.blog_posts (status, published_at desc);

-- ── Panelden yüklenen fotoğraflar ──────────────────────────────────────────────
create table if not exists public.blog_photos (
  key text primary key check (key ~ '^[a-z0-9-]{6,60}$'),
  path text not null unique,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  alt text not null check (char_length(alt) between 1 and 200),
  created_at timestamptz not null default now(),
  created_by text
);

-- ── RLS: istemci erişimi kapalı (yalnızca service role) ─────────────────────────
alter table public.blog_posts enable row level security;
alter table public.blog_photos enable row level security;

-- ── Fotoğraf deposu ────────────────────────────────────────────────────────────
-- Herkese açık okunur; yükleme yalnızca sunucudan yapılır (konum bilgisi silinerek).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog-photos', 'blog-photos', true, 5242880, array['image/webp'])
on conflict (id) do update set public = true;

-- PostgREST şema önbelleğini yenile (yeni tablolar API'de hemen görünsün).
notify pgrst, 'reload schema';

-- Kurulum kontrolü: iki tablo ve fotoğraf deposu görünmeli.
select 'blog_posts' as tablo, count(*) as satir from public.blog_posts
union all select 'blog_photos', count(*) from public.blog_photos
union all select 'storage: blog-photos', count(*) from storage.buckets where id = 'blog-photos';
