-- Run in Supabase SQL Editor (bir kez).
-- Paraşüt faturaları: bağlantı bilgisi, fatura kuyruğu, geçici T.C. kimlik no kaydı.
-- Bkz. docs/PARASUT_KURULUM.md

create extension if not exists pgcrypto;

-- Tek satırlık bağlantı kaydı. Anahtarlar uygulama tarafında şifrelenip yazılır.
create table if not exists public.parasut_connection (
  id int primary key default 1 check (id = 1),
  company_id text,
  company_name text,
  access_token_enc text,
  refresh_token_enc text,
  access_expires_at timestamptz,
  refreshed_at timestamptz,
  needs_reauth boolean not null default false,
  last_error text,
  -- Aynı anda iki yenileme yapılmasını engeller.
  refresh_lock_until timestamptz not null default 'epoch',
  -- Bağlanma adımı (OAuth) için geçici değerler.
  oauth_state text,
  oauth_verifier_enc text,
  oauth_expires_at timestamptz,
  -- Panelden girilen KDV oranları; boşken fatura oluşturulmaz.
  vat_rate_tour numeric(5,2),
  vat_rate_yacht numeric(5,2),
  -- Açıkken taslaklar kendiliğinden e-Arşiv'e gönderilir ve PDF müşteriye e-postalanır.
  auto_issue boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.parasut_connection (id) values (1) on conflict (id) do nothing;

-- Her kart ödemesi için tek satır.
create table if not exists public.booking_invoices (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete set null,
  payment_ref text not null unique,                        -- bankaya giden sipariş no (oid)
  external_key uuid not null unique default gen_random_uuid(), -- Paraşüt'te ikinci faturayı engeller
  kind text not null default 'tour',                       -- tour | yacht
  amount numeric(12,2) not null,                           -- karttan çekilen tutar (KDV dahil)
  currency text not null default 'TRY',
  vat_rate numeric(5,2),
  paid_at timestamptz not null default now(),
  recipient_name text not null default '',
  tckn_masked text,                                        -- müşteri verdiyse yalnızca son iki hanesi
  description text not null default '',
  verified boolean not null default false,                 -- banka imzası ve tutar doğrulandı
  manual_ok boolean not null default false,                -- yönetici elle onayladı
  status text not null default 'queued',                   -- queued | processing | draft | issuing | issued | needs_review | error | skipped
  error text,
  attempts int not null default 0,
  next_attempt_at timestamptz default now(),               -- boşsa otomatik denenmez
  parasut_contact_id text,
  parasut_invoice_id text,
  drafted_at timestamptz,                                  -- taslak oluştu ve toplamı tuttu
  issue_requested boolean not null default false,          -- e-Arşiv'e gönderilsin
  issue_started_at timestamptz,
  parasut_job_id text,
  e_document_type text,                                    -- e_archives | e_invoices
  e_document_id text,
  invoice_no text,
  issued_at timestamptz,
  mail_status text,                                        -- pending | sent | failed | no_address
  mail_seq int not null default 0,
  mailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists booking_invoices_due_idx on public.booking_invoices (status, next_attempt_at);
create index if not exists booking_invoices_created_idx on public.booking_invoices (created_at desc);
create index if not exists booking_invoices_booking_idx on public.booking_invoices (booking_id);

-- Müşteri T.C. kimlik numarasını verdiyse faturası oluşana kadar burada (şifreli) durur, sonra silinir.
create table if not exists public.booking_invoice_identity (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  tckn_enc text not null,
  created_at timestamptz not null default now()
);

-- Yalnızca sunucu (service role) erişir; tarayıcıdan okunamaz.
alter table public.parasut_connection enable row level security;
alter table public.booking_invoices enable row level security;
alter table public.booking_invoice_identity enable row level security;
