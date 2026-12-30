'use client'

import { ArrowRight, ChevronRight, Clock, MapPin, Star, UtensilsCrossed } from 'lucide-react'
import { CTA_LABELS } from '@/lib/onboard/config'
import { istanbulClock, type TourState } from '@/lib/onboard/tourState'
import { getMenuPageUi, type MenuCategoryKey } from '@/lib/i18n/menuPageUi'
import { formatQrPrice } from '@/lib/qrMenu/customerText'
import type { MenuItemCard } from '@/lib/menu/types'
import type { OnboardView } from '@/lib/onboard/paths'
import type { CtaKey, EffectiveProgram, L10n, OnboardContent, PhaseContent, PortalLocation, Promo } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { TourNow } from './TourStatus'
import { VesselMap } from './VesselMap'
import { BTN_OUTLINE, BTN_PRIMARY, INK, LangSwitch, LINE, Logo, MUTED, PRIMARY, SectionTitle, VIEW_ICONS } from './ui'

/** Menü ana ekranın en üstünde ayrıca duruyor; değerlendirme en altta düğme olarak. */
const SERVICE_VIEWS: OnboardView[] = ['concierge', 'orders', 'program', 'explore', 'guide', 'wifi', 'help']

/** Ana ekrandaki kısayollardan menü, program ve değerlendirme zaten kendi yerinde. */
const HIDDEN_CTAS: CtaKey[] = ['menu', 'program', 'feedback']

export type { PortalLocation }

export type MenuCategoryTile = {
  key: string
  label: string
  count: number
  imageUrl: string | null
  imageFit?: 'cover' | 'contain'
  imageColor?: string | null
}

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
  menuCategories: MenuCategoryTile[]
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
  const showSuggestions = p.ordering && p.suggestions.length > 0
  const ctas = p.phase.ctas.filter((c) => !HIDDEN_CTAS.includes(c))
  const menuIntro = !location ? t.menuIntroBrowse : p.ordering ? t.menuIntroOrder : t.menuClosed

  return (
    <div className="bg-white pb-6">
      {/* ── Karşılama ── */}
      <header className="relative overflow-hidden bg-[#0b2545] text-white">
        {p.heroImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.heroImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/80" aria-hidden />
        <div className="relative mx-auto max-w-xl px-4 pb-6 pt-[max(8px,env(safe-area-inset-top))]">
          <div className="flex h-12 items-center justify-between">
            <Logo url={content.logoUrl} onDark className="h-7" />
            <LangSwitch locale={locale} label={t.langLabel} onDark />
          </div>
          <div className="mt-14" data-testid="onboard-phase">
            <p className="text-[12.5px] font-extrabold uppercase tracking-[0.12em] text-white/85">{loc(content.tourTitle)}</p>
            <h1 className="mt-1.5 text-[32px] font-extrabold uppercase leading-[1.05] [-webkit-text-stroke:0.4px_currentColor]">{loc(p.phase.title)}</h1>
            {loc(p.phase.body) && <p className="mt-2 max-w-md text-[15px] leading-snug text-white/90">{loc(p.phase.body)}</p>}
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14.5px] font-semibold">
              <span className="inline-flex items-center gap-1.5" data-testid={location ? 'onboard-location' : undefined}>
                <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                {location ? `${location.name}${location.deck ? ` · ${location.deck}` : ''}` : content.boatName ?? 'Poseidon'}
              </span>
              {location?.ticketClass && <span className="rounded bg-white px-2 py-0.5 text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2545]">{location.ticketClass}</span>}
              <span className="inline-flex items-center gap-1.5" title={t.istanbulTime}>
                <Clock className="h-4 w-4 shrink-0" aria-hidden />
                <span className="tabular-nums" suppressHydrationWarning>{istanbulClock(nowMs)}</span>
              </span>
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-xl">
        {p.notices && <div className="space-y-2.5 px-4 pt-4">{p.notices}</div>}

        {/* ── Menü: ana ekranın ilk işi ── */}
        <section className="px-4 pb-7 pt-6" data-testid="home-menu">
          <SectionTitle>{t.menuTitle}</SectionTitle>
          <p className="-mt-1.5 text-[15px] leading-relaxed" style={{ color: MUTED }}>{menuIntro}</p>

          {showSuggestions ? (
            <>
              <p className="mb-2.5 mt-5 text-[13px] font-extrabold uppercase tracking-[0.06em]" style={{ color: INK }}>
                {t.suggested}
                {cats.length > 0 && <span className="font-semibold normal-case tracking-normal" style={{ color: MUTED }}> · {cats.map((c) => menuUi.categories[c]).join(', ')}</span>}
              </p>
              <Rail>
                {p.suggestions.map((it) => (
                  <Tile
                    key={it._id}
                    onClick={() => p.onNavigate('menu', { category: it.category })}
                    imageUrl={it.imageUrl}
                    imageFit={it.imageFit}
                    imageColor={it.imageColor}
                    title={it.title}
                    sub={price(it.price)}
                  />
                ))}
              </Rail>
            </>
          ) : (
            p.menuCategories.length > 0 && (
              <div className="mt-5">
                <Rail>
                  {p.menuCategories.map((c) => (
                    <Tile
                      key={c.key}
                      onClick={() => p.onNavigate('menu', { category: c.key })}
                      imageUrl={c.imageUrl}
                      imageFit={c.imageFit}
                      imageColor={c.imageColor}
                      title={c.label}
                      sub={menuUi.itemCount(c.count)}
                      testId={`menu-cat-tile-${c.key}`}
                    />
                  ))}
                </Rail>
              </div>
            )
          )}

          <button type="button" onClick={() => p.onNavigate('menu')} className={`${BTN_PRIMARY} mt-5 h-14 w-full text-[15.5px]`} data-testid="home-menu-open">
            <UtensilsCrossed className="h-5 w-5" aria-hidden />
            {p.ordering ? t.menuOpenOrder : t.menuOpenBrowse}
          </button>
        </section>

        {/* ── Bugünkü tur ── */}
        <section className="border-t px-4 py-7" style={{ borderColor: LINE }}>
          <SectionTitle
            aside={
              <button type="button" onClick={() => p.onNavigate('program')} className="inline-flex items-center gap-1 pb-0.5 text-[13px] font-extrabold uppercase tracking-wide" style={{ color: PRIMARY }}>
                {t.seeProgram}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            }
          >
            {t.todayTour}
          </SectionTitle>
          <TourNow
            program={program}
            tour={tour}
            nowMs={nowMs}
            locale={locale}
            t={t}
            loc={loc}
            boardingTime={content.boardingTime}
            meetingPoint={content.meetingPoint}
          />
          {ctas.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {ctas.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => p.onCta(c)}
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-[#cfd9e5] px-3.5 text-[14px] font-bold"
                  style={{ color: INK }}
                >
                  {loc(CTA_LABELS[c])}
                  <ChevronRight className="h-4 w-4" style={{ color: PRIMARY }} aria-hidden />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* ── Denizde neredeyiz? ── */}
        <VesselMap vessel={content.vessel} t={t} />

        {/* ── Hizmetler: düz liste ── */}
        <section className="border-t px-4 py-7" style={{ borderColor: LINE }}>
          <SectionTitle>{t.services}</SectionTitle>
          <ul className="divide-y border-y" style={{ borderColor: LINE }}>
            {SERVICE_VIEWS.map((v) => {
              const Icon = VIEW_ICONS[v]
              const badge = p.badges[v] ?? 0
              return (
                <li key={v} style={{ borderColor: LINE }}>
                  <button type="button" onClick={() => p.onNavigate(v)} className="flex w-full items-center gap-3.5 py-3.5 text-left" data-testid={`service-${v}`}>
                    <Icon className="h-[22px] w-[22px] shrink-0" style={{ color: PRIMARY }} strokeWidth={2} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15.5px] font-bold leading-tight" style={{ color: INK }}>{t.views[v as keyof OnboardText['views']]}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug" style={{ color: MUTED }}>{t.viewHints[v as keyof OnboardText['viewHints']]}</span>
                    </span>
                    {badge > 0 && (
                      <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#d6336c] px-1.5 text-[12px] font-bold text-white">{badge}</span>
                    )}
                    <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {/* ── Tanıtımlar (yönetimden açılıp kapatılır; açılır pencere yok) ── */}
        {p.promos.length > 0 && (
          <section className="border-t px-4 py-7" style={{ borderColor: LINE }}>
            <SectionTitle>{t.discover}</SectionTitle>
            <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {p.promos.map((promo) => (
                <li key={promo.key} className="w-[80%] max-w-[300px] shrink-0 snap-start">
                  <button
                    type="button"
                    onClick={() => p.onPromo(promo)}
                    className="flex h-full w-full flex-col overflow-hidden rounded-lg border bg-white text-left"
                    style={{ borderColor: LINE }}
                    data-testid={`promo-${promo.key}`}
                  >
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#0b2545]">
                      {promo.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={promo.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <p className="text-[16.5px] font-extrabold leading-snug" style={{ color: INK }}>{loc(promo.title)}</p>
                      {loc(promo.body) && <p className="mt-1 line-clamp-3 text-[14px] leading-snug" style={{ color: MUTED }}>{loc(promo.body)}</p>}
                      <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-extrabold uppercase tracking-wide" style={{ color: PRIMARY }}>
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

        {/* ── Değerlendirme: en altta ── */}
        <section className="border-t px-4 pb-2 pt-7" style={{ borderColor: LINE }}>
          <button type="button" onClick={() => p.onNavigate('feedback')} className={`${BTN_OUTLINE} h-12 w-full`} data-testid="service-feedback">
            <Star className="h-[18px] w-[18px]" aria-hidden />
            {t.rateCta}
          </button>
          <p className="mt-6 text-[12.5px] leading-relaxed" style={{ color: MUTED }}>{t.planNote}</p>
        </section>
      </div>
    </div>
  )
}

function Rail({ children }: { children: React.ReactNode }) {
  return <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</ul>
}

function Tile({
  onClick,
  imageUrl,
  imageFit,
  imageColor,
  title,
  sub,
  testId,
}: {
  onClick: () => void
  imageUrl: string | null
  imageFit?: 'cover' | 'contain'
  imageColor?: string | null
  title: string
  sub: string
  testId?: string
}) {
  return (
    <li className="w-[124px] shrink-0 snap-start">
      <button type="button" onClick={onClick} className="block w-full text-left" data-testid={testId}>
        <div className="aspect-square w-full overflow-hidden rounded-lg" style={{ background: imageColor ?? '#eef2f6' }}>
          {imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" loading="lazy" className={`h-full w-full ${imageFit === 'contain' ? 'object-contain p-3' : 'object-cover'}`} />
          )}
        </div>
        <p className="mt-2 line-clamp-2 text-[14.5px] font-bold leading-snug" style={{ color: INK }}>{title}</p>
        <p className="mt-0.5 text-[13px] tabular-nums" style={{ color: MUTED }}>{sub}</p>
      </button>
    </li>
  )
}
