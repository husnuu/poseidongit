'use client'

import {
  Armchair,
  BatteryCharging,
  ChevronLeft,
  Compass,
  ConciergeBell,
  Crown,
  GlassWater,
  House,
  Info,
  LifeBuoy,
  type LucideIcon,
  MessageSquareHeart,
  Layers,
  Receipt,
  Route,
  Shirt,
  ShowerHead,
  Star,
  Sun,
  Toilet,
  Umbrella,
  UtensilsCrossed,
  Waves,
  Wifi,
  Headset,
  BookOpen,
  HandPlatter,
  SprayCan,
  CupSoda,
  HandHelping,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { OnboardView } from '@/lib/onboard/paths'
import type { ConciergeServiceKey } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'

/* Sitenin renkleri (app/globals.css: --primary, --secondary, --text-color). */
export const NAVY = '#0b2545'
export const NAVY_SOFT = '#13315c'
export const PRIMARY = '#2168b8'
export const INK = '#131719'
export const MUTED = '#5b6470'
export const OK = '#0f8a4f'
export const LINE = '#e4e8ee'

/** Sitedeki butonlarla aynı: köşesi az yuvarlak, kalın büyük harf. */
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#2168b8] px-5 text-[14.5px] font-extrabold uppercase tracking-wide text-white transition hover:brightness-110 active:brightness-95 disabled:opacity-50'
export const BTN_OUTLINE =
  'inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[#2168b8] bg-white px-5 text-[14.5px] font-extrabold uppercase tracking-wide text-[#2168b8] transition hover:bg-[#f2f7fc] disabled:opacity-50'
/** Bölüm başlığı: sitedeki gibi büyük harf, kalın, marka mavisi. */
export const HEADING = 'font-extrabold uppercase leading-[1.15] tracking-[0.01em] text-[#2168b8] [-webkit-text-stroke:0.3px_currentColor]'

/** Alt menü yüksekliği (güvenli alan hariç). Menü sayfasının sabit çubuğu bunun üstünde durur. */
export const NAV_H = 68
export const NAV_OFFSET_CSS = `calc(${NAV_H}px + env(safe-area-inset-bottom))`

export const VIEW_ICONS: Record<OnboardView, LucideIcon> = {
  home: House,
  menu: UtensilsCrossed,
  program: Route,
  concierge: ConciergeBell,
  orders: Receipt,
  explore: Compass,
  guide: BookOpen,
  wifi: Wifi,
  help: Headset,
  feedback: MessageSquareHeart,
}

export const GUIDE_ICON: Record<string, LucideIcon> = {
  bar: GlassWater,
  wc: Toilet,
  changing: Shirt,
  shower: ShowerHead,
  shade: Umbrella,
  sun: Sun,
  eco: Armchair,
  premium: Star,
  first: Crown,
  safety: LifeBuoy,
  charging: BatteryCharging,
  platform: Waves,
  info: Info,
}

export const SERVICE_ICON: Record<ConciergeServiceKey, LucideIcon> = {
  waiter: HandPlatter,
  clean: SprayCan,
  napkins: Layers,
  glasses: CupSoda,
  help: HandHelping,
}

export function LangSwitch({ locale, label, onDark = false }: { locale: 'tr' | 'en'; label: string; onDark?: boolean }) {
  const switchTo = (next: 'tr' | 'en') => {
    if (next === locale) return
    const url = new URL(window.location.href)
    url.searchParams.set('lang', next)
    window.location.assign(url.toString())
  }
  return (
    <div className="flex items-center" role="group" aria-label={label}>
      {(['tr', 'en'] as const).map((l, i) => (
        <span key={l} className="flex items-center">
          {i > 0 && <span className={`mx-0.5 h-3.5 w-px ${onDark ? 'bg-white/40' : 'bg-zinc-300'}`} aria-hidden />}
          <button
            type="button"
            onClick={() => switchTo(l)}
            aria-pressed={l === locale}
            lang={l}
            className={`h-9 min-w-[38px] px-2 text-[13.5px] font-extrabold tracking-wide transition-colors ${
              l === locale ? (onDark ? 'text-white' : 'text-[#2168b8]') : onDark ? 'text-white/60' : 'text-zinc-400'
            }`}
          >
            {l === 'tr' ? 'TR' : 'EN'}
          </button>
        </span>
      ))}
    </div>
  )
}

export function Logo({ url, onDark = false, className = 'h-7' }: { url: string | null; onDark?: boolean; className?: string }) {
  if (!url) {
    return (
      <span className={`text-[19px] font-bold tracking-[0.18em] ${onDark ? 'text-white' : 'text-[#0b2545]'}`} aria-label="Poseidon">
        POSEIDON
      </span>
    )
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="Poseidon" className={`${className} w-auto object-contain`} style={onDark ? { filter: 'brightness(0) invert(1)' } : undefined} />
}

/** Alt alt sayfaların başlığı (geri + başlık). */
export function ViewHeader({ title, onBack, backLabel, right }: { title: string; onBack: () => void; backLabel: string; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-30 border-b border-[#e4e8ee] bg-white">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#2168b8] transition-colors hover:bg-[#f2f7fc]"
          aria-label={backLabel}
        >
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </button>
        <h1 className={`min-w-0 flex-1 truncate text-[17px] ${HEADING}`}>
          {title}
        </h1>
        {right}
      </div>
    </div>
  )
}

const NAV_ITEMS: OnboardView[] = ['home', 'menu', 'program', 'concierge', 'orders']

export function BottomNav({
  active,
  t,
  onNavigate,
  hrefFor,
  badges,
}: {
  active: OnboardView
  t: OnboardText
  onNavigate?: (v: OnboardView) => void
  hrefFor?: (v: OnboardView) => string
  badges?: Partial<Record<OnboardView, number>>
}) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e4e8ee] bg-white"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Poseidon Onboard"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5" style={{ height: NAV_H }}>
        {NAV_ITEMS.map((v) => {
          const Icon = VIEW_ICONS[v]
          const on = v === active
          const badge = badges?.[v] ?? 0
          const inner = (
            <>
              <span className={`absolute inset-x-3 top-0 h-[3px] rounded-b-full ${on ? 'bg-[#2168b8]' : 'bg-transparent'}`} aria-hidden />
              <span className="relative flex h-8 w-14 items-center justify-center">
                <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.3 : 1.8} aria-hidden />
                {badge > 0 && (
                  <span className="absolute -right-0.5 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d6336c] px-1 text-[11px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </span>
              <span className={`mt-0.5 text-[11.5px] leading-tight ${on ? 'font-extrabold' : 'font-semibold'}`}>{t.nav[v as keyof OnboardText['nav']]}</span>
            </>
          )
          const cls = `relative flex h-full w-full flex-col items-center justify-center ${on ? 'text-[#2168b8]' : 'text-[#5b6470]'}`
          return (
            <li key={v}>
              {hrefFor ? (
                <a href={hrefFor(v)} className={cls} aria-current={on ? 'page' : undefined}>
                  {inner}
                </a>
              ) : (
                <button type="button" onClick={() => onNavigate?.(v)} className={cls} aria-current={on ? 'page' : undefined}>
                  {inner}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function Notice({ tone = 'info', children, action }: { tone?: 'info' | 'warning' | 'error' | 'ok'; children: ReactNode; action?: ReactNode }) {
  const styles = {
    info: 'border-[#2168b8] bg-[#f2f7fc] text-[#123a66]',
    warning: 'border-amber-500 bg-amber-50 text-amber-950',
    error: 'border-rose-500 bg-rose-50 text-rose-950',
    ok: 'border-emerald-600 bg-emerald-50 text-emerald-950',
  }[tone]
  return (
    <div className={`flex items-start justify-between gap-3 rounded-r-lg border-l-4 px-4 py-3 text-[14.5px] leading-snug ${styles}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="min-w-0">{children}</div>
      {action}
    </div>
  )
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3.5 flex items-end justify-between gap-3">
      <h2 className={`text-[21px] ${HEADING}`}>{children}</h2>
      {aside}
    </div>
  )
}
