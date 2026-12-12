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

export const NAVY = '#0b2545'
export const NAVY_SOFT = '#13315c'
export const PRIMARY = '#2168b8'
export const INK = '#0b1b33'
export const MUTED = '#4a5a70'
export const OK = '#0f8a4f'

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
    <div
      className={`flex items-center gap-0.5 rounded-full p-0.5 ${onDark ? 'bg-white/15 backdrop-blur' : 'bg-zinc-100'}`}
      role="group"
      aria-label={label}
    >
      {(['tr', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => switchTo(l)}
          aria-pressed={l === locale}
          lang={l}
          className={`h-8 min-w-[42px] rounded-full px-3 text-[13px] font-semibold transition-colors ${
            l === locale ? (onDark ? 'bg-white text-[#0b2545]' : 'bg-white text-zinc-900 shadow-sm') : onDark ? 'text-white/85' : 'text-zinc-500'
          }`}
        >
          {l === 'tr' ? 'TR' : 'EN'}
        </button>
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
    <div className="sticky top-0 z-30 border-b border-zinc-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#0b2545] transition-colors hover:bg-zinc-100"
          aria-label={backLabel}
        >
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[18px] font-semibold" style={{ color: INK }}>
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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-white/95 backdrop-blur-md"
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
              <span className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${on ? 'bg-[#e8f0fa]' : ''}`}>
                <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                {badge > 0 && (
                  <span className="absolute -right-0.5 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d6336c] px-1 text-[11px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </span>
              <span className={`mt-0.5 text-[11.5px] leading-tight ${on ? 'font-semibold' : 'font-medium'}`}>{t.nav[v as keyof OnboardText['nav']]}</span>
            </>
          )
          const cls = `flex h-full w-full flex-col items-center justify-center ${on ? 'text-[#0b2545]' : 'text-[#5b6b80]'}`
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
    info: 'border-[#cfe0f5] bg-[#f2f7fd] text-[#123a66]',
    warning: 'border-amber-200 bg-amber-50 text-amber-950',
    error: 'border-rose-200 bg-rose-50 text-rose-950',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  }[tone]
  return (
    <div className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-[14.5px] leading-snug ${styles}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="min-w-0">{children}</div>
      {action}
    </div>
  )
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="text-[19px] font-semibold tracking-tight" style={{ color: INK }}>
        {children}
      </h2>
      {aside}
    </div>
  )
}
