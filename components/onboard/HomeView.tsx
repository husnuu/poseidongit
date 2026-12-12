'use client'

import { ArrowRight, ChevronRight, Clock, MapPin, QrCode } from 'lucide-react'
import { CTA_LABELS } from '@/lib/onboard/config'
import { istanbulClock, type TourState } from '@/lib/onboard/tourState'
import { getMenuPageUi, type MenuCategoryKey } from '@/lib/i18n/menuPageUi'
import { formatQrPrice } from '@/lib/qrMenu/customerText'
import type { MenuItemCard } from '@/lib/menu/types'
import type { OnboardView } from '@/lib/onboard/paths'
import type { CtaKey, EffectiveProgram, L10n, OnboardContent, PhaseContent, PortalLocation, Promo } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { TourStatusCard } from './TourStatus'
import { VesselMap } from './VesselMap'
import { INK, LangSwitch, Logo, MUTED, NAVY, PRIMARY, SectionTitle, VIEW_ICONS } from './ui'

const SERVICE_VIEWS: OnboardView[] = ['menu', 'concierge', 'program', 'explore', 'orders', 'guide', 'wifi', 'help', 'feedback']

export type { PortalLocation }

type Props = {
  locale: 'tr' | 'en'
  t: OnboardText
  loc: (v: L10n) => string
  content: OnboardContent
  program: EffectiveProgram
  tour: TourState
  nowMs: number
  location: PortalLocation | null
  phase: PhaseContent
  heroImage: string | null
  notices: React.ReactNode
  suggestions: MenuItemCard[]
  ordering: boolean
  promos: Promo[]
  onNavigate: (v: OnboardView, opts?: { cove?: string; category?: string }) => void
  onCta: (c: CtaKey) => void
  onPromo: (p: Promo) => void
  badges: Partial<Record<OnboardView, number>>
}

export function HomeView(p: Props) {
  const { locale, t, loc, content, program, tour, nowMs, location } = p
  const menuUi = getMenuPageUi(locale)
  const price = (n: number) => formatQrPrice(n, t.numberLocale)
  const cats = p.phase.menuCategories.filter((c): c is MenuCategoryKey => c in menuUi.categories)
  const prominentFeedback = tour.phase === 'returning' || tour.phase === 'after'

  return (
    <div className="pb-8">
      {/* ── Karşılama ── */}
      <header className="relative overflow-hidden text-white" style={{ background: NAVY }}>
        {p.heroImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.heroImage} alt="" className="absolute inset-0 h-full w-full animate-[onboardZoom_18s_ease-out_both] object-cover opacity-70 motion-reduce:animate-none" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#06152b]/70 via-[#0b2545]/45 to-[#0b2545]" aria-hidden />
        <div className="relative mx-auto max-w-xl px-5 pb-24 pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex h-12 items-center justify-between">
            <Logo url={content.logoUrl} onDark className="h-7" />
            <LangSwitch locale={locale} label={t.langLabel} onDark />
          </div>
          <p className="mt-7 text-[13px] font-medium tracking-[0.2em] text-white/80">{loc(content.tourTitle)}</p>
          <h1 className="font-onboard-display mt-1 text-[44px] font-semibold leading-[1.02] tracking-tight">{t.welcome}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {location ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-[14.5px] font-medium backdrop-blur" data-testid="onboard-location">
                <MapPin className="h-4 w-4" aria-hidden />
                {location.name}
                {location.deck ? ` · ${location.deck}` : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-[13.5px] backdrop-blur">
                <QrCode className="h-4 w-4" aria-hidden />
                {content.boatName ?? 'Poseidon'}
              </span>
            )}
            {location?.ticketClass && (
              <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-semibold text-[#0b2545]">
                {location.ticketClass}
              </span>
            )}
          </div>
          <p className="mt-5 flex items-baseline gap-2">
            <Clock className="h-4 w-4 self-center text-white/80" aria-hidden />
            <span className="text-[26px] font-semibold tabular-nums" suppressHydrationWarning>{istanbulClock(nowMs)}</span>
            <span className="text-[13px] text-white/80">{t.istanbulTime}</span>
          </p>
        </div>
      </header>

      <div className="relative mx-auto -mt-16 max-w-xl px-4">
        <TourStatusCard
          program={program}
          tour={tour}
          nowMs={nowMs}
          locale={locale}
          t={t}
          loc={loc}
          boardingTime={content.boardingTime}
          meetingPoint={content.meetingPoint}
          onOpenProgram={() => p.onNavigate('program')}
        />
      </div>

      <div className="mx-auto max-w-xl px-4">
        {p.notices && <div className="mt-4 space-y-2.5">{p.notices}</div>}

        {!location && <p className="mt-4 rounded-2xl bg-[#f2f7fc] px-4 py-3 text-[14.5px] leading-snug" style={{ color: INK }}>{t.generalAccess}</p>}

        {/* ── Saate göre içerik ── */}
        <section className="mt-7 animate-[onboardIn_.4s_ease-out] motion-reduce:animate-none" data-testid="onboard-phase">
          <h2 className="font-onboard-display text-[28px] font-semibold leading-tight" style={{ color: NAVY }}>{loc(p.phase.title)}</h2>
          <p className="mt-2 text-[16px] leading-relaxed" style={{ color: INK }}>{loc(p.phase.body)}</p>
          {p.phase.ctas.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {p.phase.ctas
                .filter((c) => c !== 'menu' || p.ordering || !location)
                .map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => p.onCta(c)}
                    className={`inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold ${i === 0 ? 'text-white' : 'ring-1 ring-zinc-300'}`}
                    style={i === 0 ? { background: NAVY } : { color: INK }}
                  >
                    {loc(CTA_LABELS[c])}
                    {i === 0 && <ArrowRight className="h-4 w-4" aria-hidden />}
                  </button>
                ))}
            </div>
          )}
          {p.ordering && p.suggestions.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-[14px] font-semibold" style={{ color: MUTED }}>
                {t.suggested}
                {cats.length > 0 && <span className="font-normal"> · {cats.map((c) => menuUi.categories[c]).join(', ')}</span>}
              </p>
              <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {p.suggestions.map((it) => (
                  <li key={it._id} className="w-[150px] shrink-0 snap-start">
                    <button type="button" onClick={() => p.onNavigate('menu', { category: it.category })} className="block w-full text-left">
                      <div className="aspect-square w-full overflow-hidden rounded-2xl" style={{ background: it.imageColor ?? '#eef2f6' }}>
                        {it.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={it.imageUrl} alt="" loading="lazy" className={`h-full w-full ${it.imageFit === 'contain' ? 'object-contain p-3' : 'object-cover'}`} />
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 text-[14.5px] font-semibold leading-snug" style={{ color: INK }}>{it.title}</p>
                      <p className="mt-0.5 text-[14px] tabular-nums" style={{ color: MUTED }}>{price(it.price)}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ── Denizde neredeyiz? (VesselFinder) ── */}
        <VesselMap vessel={content.vessel} t={t} />

        {/* ── Hizmetler ── */}
        <section className="mt-9">
          <SectionTitle>{t.services}</SectionTitle>
          <ul className="grid grid-cols-2 gap-3">
            {SERVICE_VIEWS.map((v) => {
              const Icon = VIEW_ICONS[v]
              const wide = v === 'feedback'
              const highlight = (v === 'feedback' && prominentFeedback) || (v === 'menu' && tour.lunchNow)
              const badge = p.badges[v] ?? 0
              return (
                <li key={v} className={wide ? 'col-span-2' : ''}>
                  <button
                    type="button"
                    onClick={() => p.onNavigate(v)}
                    className={`group relative flex w-full items-center gap-3 rounded-[22px] px-4 py-4 text-left transition-[transform,box-shadow] active:scale-[0.98] ${
                      highlight ? 'text-white shadow-[0_14px_30px_-12px_rgba(11,37,69,0.6)]' : 'bg-white shadow-[0_6px_20px_-12px_rgba(11,37,69,0.35)] ring-1 ring-black/[0.05] hover:shadow-md'
                    } ${wide ? '' : 'min-h-[104px] flex-col items-start justify-between'}`}
                    style={highlight ? { background: `linear-gradient(135deg, ${NAVY}, ${PRIMARY})` } : undefined}
                    data-testid={`service-${v}`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${highlight ? 'bg-white/15 text-white' : 'bg-[#eef3f9]'}`}
                      style={highlight ? undefined : { color: NAVY }}
                    >
                      <Icon className="h-[22px] w-[22px]" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15.5px] font-semibold leading-tight" style={highlight ? undefined : { color: INK }}>
                        {t.views[v as keyof OnboardText['views']]}
                      </span>
                      <span className={`mt-0.5 block text-[12.5px] leading-snug ${highlight ? 'text-white/85' : ''}`} style={highlight ? undefined : { color: MUTED }}>
                        {t.viewHints[v as keyof OnboardText['viewHints']]}
                      </span>
                    </span>
                    {wide && <ChevronRight className="h-5 w-5 shrink-0 opacity-70" aria-hidden />}
                    {badge > 0 && (
                      <span className="absolute right-3 top-3 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#d6336c] px-1.5 text-[12px] font-bold text-white">{badge}</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {/* ── Tanıtım kartları (yönetimden açılıp kapatılır; açılır pencere yok) ── */}
        {p.promos.length > 0 && (
          <section className="mt-9">
            <SectionTitle>{t.discover}</SectionTitle>
            <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {p.promos.map((promo) => (
                <li key={promo.key} className="w-[84%] max-w-[340px] shrink-0 snap-start">
                  <button
                    type="button"
                    onClick={() => p.onPromo(promo)}
                    className="relative block h-full min-h-[200px] w-full overflow-hidden rounded-[24px] text-left text-white"
                    style={{ background: `linear-gradient(135deg, ${NAVY}, #1d4f8a)` }}
                    data-testid={`promo-${promo.key}`}
                  >
                    {promo.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={promo.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#06152b]/90 via-[#06152b]/40 to-transparent" aria-hidden />
                    <div className="relative flex h-full min-h-[200px] flex-col justify-end p-4">
                      <p className="font-onboard-display text-[22px] font-semibold leading-tight">{loc(promo.title)}</p>
                      {loc(promo.body) && <p className="mt-1 text-[14px] leading-snug text-white/90">{loc(promo.body)}</p>}
                      <span className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold">
                        {loc(promo.cta)}
                        <ArrowRight className="h-4 w-4" aria-hidden />
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-8 text-[13px] leading-relaxed" style={{ color: MUTED }}>{t.planNote}</p>
      </div>
    </div>
  )
}
