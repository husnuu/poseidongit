'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'

/**
 * Biletçi, check-in ve admin panellerinin ortak görünümü. Sade iş aracı dili:
 * beyaz zemin, ince ayırıcı çizgiler, normal yazımlı başlıklar, marka mavisi
 * yalnızca birincil eylem ve seçili durumlar için. Kutu içinde kutu yok.
 */
export const ui = {
  page: 'min-h-[100dvh] bg-white text-[#16191d] antialiased',
  /** Gerçekten çerçeve gereken yerler (özet paneli, modal) için. */
  panel: 'rounded-lg border border-[#e3e6ea] bg-white',
  h1: 'text-[22px] font-semibold tracking-[-0.01em] text-[#16191d] sm:text-2xl',
  sectionTitle: 'text-[15px] font-semibold text-[#16191d]',
  muted: 'text-[#646b75]',
  label: 'mb-1.5 block text-[13px] font-medium text-[#3b4149]',
  input:
    'h-11 w-full rounded-md border border-[#d4d8dd] bg-white px-3 text-[15px] text-[#16191d] placeholder:text-[#9aa1a9] transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-[#f6f7f9]',
  btnPrimary:
    'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 text-[15px] font-semibold text-white transition-colors hover:bg-primary-dark disabled:pointer-events-none disabled:opacity-50',
  btnSecondary:
    'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-[#d4d8dd] bg-white px-4 text-[15px] font-medium text-[#16191d] transition-colors hover:bg-[#f6f7f9] disabled:pointer-events-none disabled:opacity-50',
  btnGhost:
    'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium text-[#646b75] transition-colors hover:bg-[#f1f3f5] hover:text-[#16191d] disabled:pointer-events-none disabled:opacity-50',
  iconBtn:
    'inline-flex h-9 w-9 items-center justify-center rounded-md text-[#646b75] transition-colors hover:bg-[#f1f3f5] hover:text-[#16191d] disabled:pointer-events-none disabled:opacity-30',
  th: 'px-3 py-2.5 text-left text-xs font-medium text-[#646b75] first:pl-0 last:pr-0',
  td: 'px-3 py-3 first:pl-0 last:pr-0',
  num: 'text-right tabular-nums',
  divider: 'border-[#e9ebee]',
}

export function formatTL(n: number): string {
  const v = Math.round(n * 100) / 100
  // Bölünmez boşluk: "₺" dar ekranda tek başına alt satıra düşmesin.
  return `${v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺`
}

export function formatDateLong(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  return new Date(`${date}T12:00:00`).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
}

/** "Balık Menü" → "Balık" (tablolarda kısa sütun adı). */
export function mealShort(label: string): string {
  const s = label.trim().replace(/\s+men(ü|u)(s(ü|u))?$/i, '').trim()
  return s || label.trim()
}

export function istanbulToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Sitenin logosu (Sanity siteSettings.logo) — yoksa yazı logo. */
export function SiteLogo({ className = 'h-8' }: { className?: string }) {
  const [logo, setLogo] = useState<{ url: string | null; alt: string | null } | null>(null)
  useEffect(() => {
    let cancelled = false
    fetch('/api/site-logo')
      .then((r) => r.json())
      .then((d: { url?: string | null; alt?: string | null }) => {
        if (!cancelled) setLogo({ url: d.url ?? null, alt: d.alt ?? null })
      })
      .catch(() => {
        if (!cancelled) setLogo({ url: null, alt: null })
      })
    return () => {
      cancelled = true
    }
  }, [])
  if (logo?.url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo.url} alt={logo.alt ?? 'Logo'} className={`${className} w-auto object-contain`} />
  }
  return (
    <span className="text-lg font-bold tracking-tight text-[#16191d]" aria-label="Poseidon">
      {logo ? 'Poseidon' : ''}
    </span>
  )
}

type TabDef<T extends string> = { value: T; label: string; badge?: ReactNode }

/** Alt çizgili sekmeler. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className = '',
  tall = false,
}: {
  tabs: TabDef<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
  /** Üst barın tam yüksekliği (masaüstü). */
  tall?: boolean
}) {
  return (
    <div className={`flex gap-6 ${className}`} role="tablist">
      {tabs.map((t) => {
        const active = t.value === value
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={`relative -mb-px inline-flex ${tall ? 'h-14' : 'h-11'} items-center gap-1.5 whitespace-nowrap border-b-2 text-[14px] font-medium transition-colors ${
              active ? 'border-primary text-[#16191d]' : 'border-transparent text-[#646b75] hover:text-[#16191d]'
            }`}
          >
            {t.label}
            {t.badge}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Üst bar: logo · panel adı · (masaüstünde) sekmeler · kullanıcı · çıkış.
 * Mobilde sekmeler barın altında ikinci satırda.
 */
export function StaffHeader<T extends string>({
  panelLabel,
  userName,
  onLogout,
  tabs,
  tab,
  onTab,
}: {
  panelLabel: string
  userName?: string | null
  onLogout?: () => void
  tabs?: TabDef<T>[]
  tab?: T
  onTab?: (v: T) => void
}) {
  const hasTabs = !!(tabs && tab && onTab)
  return (
    <header className="sticky top-0 z-30 border-b border-[#e9ebee] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85 print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-5 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <SiteLogo className="h-7" />
          <span className="h-5 w-px bg-[#e3e6ea]" aria-hidden />
          <span className="truncate text-sm font-medium text-[#646b75]">{panelLabel}</span>
        </div>
        {hasTabs && (
          <div className="ml-4 hidden self-stretch md:flex">
            <Tabs tabs={tabs!} value={tab!} onChange={onTab!} tall />
          </div>
        )}
        <div className="ml-auto flex items-center gap-1">
          {userName && <span className="mr-2 hidden max-w-[200px] truncate text-sm text-[#3b4149] sm:block">{userName}</span>}
          {onLogout && (
            <button type="button" onClick={onLogout} className={ui.btnGhost}>
              Çıkış
            </button>
          )}
        </div>
      </div>
      {hasTabs && (
        <div className="overflow-x-auto px-4 md:hidden">
          <Tabs tabs={tabs!} value={tab!} onChange={onTab!} />
        </div>
      )}
    </header>
  )
}

/** Sayfa başlığı: başlık + kısa açıklama + sağda eylemler. */
export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className={ui.h1}>{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#646b75]">{subtitle}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  )
}

/** Bölüm: başlık satırı (+ sağda küçük bilgi) ve içerik. Çerçevesiz; üstte ince çizgi. */
export function Section({
  title,
  aside,
  children,
  className = '',
  first = false,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
  className?: string
  first?: boolean
}) {
  return (
    <section className={`${first ? '' : 'border-t border-[#e9ebee] pt-6'} ${className}`}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className={ui.sectionTitle}>{title}</h2>
        {aside && <div className="text-sm text-[#646b75]">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

/** Tek seçimli grup (Bugün | Yarın | Takvim, Nakit | Kart …). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
  fit = false,
  className = '',
}: {
  value: T | null
  onChange: (v: T) => void
  options: { value: T; label: ReactNode; sub?: ReactNode }[]
  size?: 'sm' | 'md'
  /** Seçenekler eşit değil, yazı kadar geniş (uzun etiketler dar ekrana sığsın). */
  fit?: boolean
  className?: string
}) {
  return (
    <div
      className={`${fit ? 'flex' : 'grid grid-flow-col auto-cols-fr'} gap-0.5 rounded-lg bg-[#eef0f3] p-0.5 ${className}`}
      role="radiogroup"
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex min-w-0 flex-col items-center justify-center whitespace-nowrap rounded-md transition-colors ${fit ? 'flex-auto px-2.5' : 'px-3'} ${
              size === 'sm' ? 'h-8 text-[13px]' : o.sub ? 'h-12 text-[14px]' : 'h-10 text-[14px]'
            } ${
              active
                ? 'bg-white font-semibold text-[#16191d] shadow-[0_1px_2px_rgba(16,24,40,0.08),0_0_0_1px_rgba(16,24,40,0.04)]'
                : 'font-medium text-[#646b75] hover:text-[#16191d]'
            }`}
          >
            <span className="flex items-center gap-1.5">{o.label}</span>
            {o.sub && <span className={`text-xs font-normal ${active ? 'text-[#646b75]' : 'text-[#8a919a]'}`}>{o.sub}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** − sayı + (kişi / menü adetleri): etiket solda, sayaç sağda; liste satırı olarak. */
export function Stepper({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max = 99,
}: {
  label: string
  hint?: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-[#16191d]">{label}</p>
        {hint && <p className="text-[13px] text-[#646b75]">{hint}</p>}
      </div>
      <div className="flex shrink-0 items-center rounded-md border border-[#d4d8dd]">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="flex h-10 w-11 items-center justify-center text-[#3b4149] transition-colors hover:bg-[#f6f7f9] disabled:text-[#c5cad0] disabled:hover:bg-transparent"
          aria-label={`${label} azalt`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-10 border-x border-[#d4d8dd] text-center text-[15px] font-semibold leading-10 tabular-nums">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="flex h-10 w-11 items-center justify-center text-[#3b4149] transition-colors hover:bg-[#f6f7f9] disabled:text-[#c5cad0] disabled:hover:bg-transparent"
          aria-label={`${label} artır`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export type StatItem = { label: string; value: ReactNode; sub?: ReactNode; tone?: 'default' | 'bad' | 'good' }

/** Metrik satırı: kutusuz, sütunlar arasında ince çizgi. */
export function Stats({ items, className = '' }: { items: StatItem[]; className?: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-y-5 border-y border-[#e9ebee] py-5 ${items.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4'} ${className}`}>
      {items.map((s, i) => (
        <div
          key={s.label}
          className={`min-w-0 border-[#e9ebee] pr-4 ${i % 2 === 1 ? 'border-l pl-4 md:pl-5' : i > 0 ? 'md:border-l md:pl-5' : ''}`}
        >
          <dt className="text-[13px] text-[#646b75]">{s.label}</dt>
          <dd
            className={`mt-1 truncate text-[22px] font-semibold tabular-nums tracking-[-0.01em] sm:text-2xl ${
              s.tone === 'bad' ? 'text-rose-600' : s.tone === 'good' ? 'text-emerald-700' : 'text-[#16191d]'
            }`}
          >
            {s.value}
          </dd>
          {s.sub && <div className="mt-0.5 text-[13px] leading-snug text-[#646b75]">{s.sub}</div>}
        </div>
      ))}
    </dl>
  )
}

/** Menü sayıları düz metin: "Balık 3 · Tavuk 2". */
export function MealText({ meals, className = '' }: { meals: { key: string; label: string; count: number }[]; className?: string }) {
  if (!meals.length) return null
  return (
    <span className={`inline-flex flex-wrap gap-x-3 gap-y-0.5 ${className}`}>
      {meals.map((m) => (
        <span key={m.key} className="whitespace-nowrap">
          {mealShort(m.label)} <span className="font-semibold tabular-nums text-[#16191d]">{m.count}</span>
        </span>
      ))}
    </span>
  )
}

/** Durum: renkli nokta + metin. */
export function StatusDot({ tone, children }: { tone: 'good' | 'bad' | 'warn' | 'info' | 'muted'; children: ReactNode }) {
  const dot =
    tone === 'good' ? 'bg-emerald-500' : tone === 'bad' ? 'bg-rose-500' : tone === 'warn' ? 'bg-amber-500' : tone === 'info' ? 'bg-primary' : 'bg-[#b5bbc2]'
  const text =
    tone === 'good' ? 'text-emerald-700' : tone === 'bad' ? 'text-rose-600' : tone === 'warn' ? 'text-amber-700' : tone === 'info' ? 'text-primary' : 'text-[#646b75]'
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium ${text}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden />
      {children}
    </span>
  )
}

/** ‹ Bugün · 4 Aralık Cuma › */
export function DateStepper({
  date,
  today,
  onChange,
  maxDate,
  caption,
}: {
  date: string
  today: string
  onChange: (d: string) => void
  maxDate?: string
  caption?: string
}) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => onChange(shiftDate(date, -1))} className={ui.iconBtn} aria-label="Önceki gün">
        <ChevronLeft className="h-[18px] w-[18px]" />
      </button>
      <div className="min-w-[170px] px-1 text-center">
        {caption && <p className="text-xs text-[#8a919a]">{caption}</p>}
        <p className="text-[15px] font-semibold first-letter:uppercase">
          {date === today ? `Bugün, ${formatDateLong(date)}` : formatDateLong(date)}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onChange(shiftDate(date, 1))}
        disabled={!!maxDate && date >= maxDate}
        className={ui.iconBtn}
        aria-label="Sonraki gün"
      >
        <ChevronRight className="h-[18px] w-[18px]" />
      </button>
      {date !== today && (
        <button type="button" onClick={() => onChange(today)} className={`${ui.btnGhost} ml-1`}>
          Bugüne dön
        </button>
      )}
    </div>
  )
}

export function Alert({ tone = 'bad', children }: { tone?: 'bad' | 'warn' | 'info'; children: ReactNode }) {
  const cls =
    tone === 'bad'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : tone === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-[#d6e4f5] bg-[#f3f8fd] text-[#1d4f8a]'
  return (
    <div className={`rounded-md border px-3.5 py-2.5 text-sm ${cls}`} role="alert">
      {children}
    </div>
  )
}

/** Giriş ekranı: ortada sade form. */
export function StaffLoginScreen({
  panelLabel,
  title,
  subtitle,
  error,
  submitting,
  onSubmit,
  footer,
}: {
  panelLabel: string
  title: string
  subtitle: string
  error?: string | null
  submitting?: boolean
  onSubmit: (email: string, password: string) => void
  footer?: ReactNode
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  return (
    <LoginShell panelLabel={panelLabel} title={title} subtitle={subtitle}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (email.trim() && password) onSubmit(email.trim().toLowerCase(), password)
        }}
      >
        {error && <Alert tone="warn">{error}</Alert>}
        <div>
          <label className={ui.label} htmlFor="staff-email">E-posta</label>
          <input
            id="staff-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={ui.input}
            autoComplete="email"
            autoFocus
            required
          />
        </div>
        <div>
          <label className={ui.label} htmlFor="staff-password">Şifre</label>
          <input
            id="staff-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={ui.input}
            autoComplete="current-password"
            required
          />
        </div>
        <button type="submit" disabled={submitting || !email.trim() || !password} className={`${ui.btnPrimary} w-full`}>
          {submitting ? 'Kontrol ediliyor…' : 'Giriş yap'}
        </button>
        {footer && <div className="pt-1 text-center text-sm text-[#646b75]">{footer}</div>}
      </form>
    </LoginShell>
  )
}

/** Giriş sayfalarının ortak iskeleti (admin girişi de kullanır). */
export function LoginShell({
  panelLabel,
  title,
  subtitle,
  children,
}: {
  panelLabel: string
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f7f8fa] text-[#16191d] antialiased" style={{ fontFamily: 'var(--font-family)' }}>
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-8 flex items-center gap-3">
            <SiteLogo className="h-8" />
            <span className="h-5 w-px bg-[#dfe2e6]" aria-hidden />
            <span className="text-sm font-medium text-[#646b75]">{panelLabel}</span>
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.01em]">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-[#646b75]">{subtitle}</p>}
          <div className="mt-6 rounded-lg border border-[#e3e6ea] bg-white p-5 sm:p-6">{children}</div>
        </div>
      </div>
    </div>
  )
}
