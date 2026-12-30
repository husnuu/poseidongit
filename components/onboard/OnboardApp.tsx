'use client'

import { Megaphone, RefreshCw, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MenuPageClient from '@/components/menu/MenuPageClient'
import QrOrderApp from '@/components/qrMenu/QrOrderApp'
import { withLocalePath } from '@/lib/i18n/paths'
import { getQrCustomerText } from '@/lib/qrMenu/customerText'
import { getMenuPageUi, type MenuCategoryKey } from '@/lib/i18n/menuPageUi'
import type { MenuItemCard } from '@/lib/menu/types'
import { isOnboardView, onboardPath, type OnboardView } from '@/lib/onboard/paths'
import { computeTourState, istanbulClock } from '@/lib/onboard/tourState'
import { getOnboardText } from '@/lib/onboard/text'
import type { ConciergeServiceKey, CtaKey, L10n, OnboardContent, OnboardLive, PortalLocation, Promo } from '@/lib/onboard/types'
import { track } from './clientStore'
import { ConciergeView } from './ConciergeView'
import { HomeView, type MenuCategoryTile } from './HomeView'
import { ExploreView, FeedbackView, GuideView, HelpView, WifiView } from './InfoViews'
import { OrdersView } from './OrdersView'
import { ProgramView } from './ProgramView'
import { useLive, useNow } from './useLive'
import { BottomNav, NAV_OFFSET_CSS, NAV_H, Notice, ViewHeader } from './ui'

type Props = {
  locale: 'tr' | 'en'
  code: string | null
  location: PortalLocation | null
  content: OnboardContent
  initialLive: OnboardLive
  menuItems: MenuItemCard[]
  conciergeServices: ConciergeServiceKey[]
  initialView: OnboardView
  initialCove: string | null
  paymentFailed: boolean
}

export default function OnboardApp(props: Props) {
  const { locale, code, location, content, menuItems, conciergeServices } = props
  const t = getOnboardText(locale)
  const loc = useCallback((v: L10n) => (locale === 'en' ? v.en || v.tr : v.tr || v.en), [locale])

  const [view, setView] = useState<OnboardView>(props.initialView)
  const [cove, setCove] = useState<string | null>(props.initialCove)
  const [preset, setPreset] = useState<{ service: ConciergeServiceKey; note: string } | null>(null)
  const [menuKey, setMenuKey] = useState(0)
  const pendingCategory = useRef<string | null>(null)

  const live = useLive(code, props.initialLive)
  const [seedMs] = useState(() => Date.parse(props.initialLive.serverTime))
  const now = useNow(live.offsetMs, seedMs)
  const program = live.live.program
  const tour = useMemo(() => computeTourState(program, now), [program, now])
  const ordering = live.live.ordering
  const orderingOpen = !!code && !!ordering?.open

  // ── Yönlendirme: ?v=<görünüm>, tarayıcının geri tuşu çalışır ──
  const urlFor = useCallback(
    (v: OnboardView, extra?: Record<string, string>) => onboardPath(code, { view: v, lang: locale === 'en' ? 'en' : null, extra }),
    [code, locale],
  )

  const navigate = useCallback(
    (v: OnboardView, opts?: { cove?: string; category?: string }) => {
      if (v === 'menu') {
        pendingCategory.current = opts?.category ?? null
        setMenuKey((k) => k + 1)
      }
      setCove(v === 'explore' ? opts?.cove ?? null : null)
      setView(v)
      window.history.pushState({ onboard: true }, '', urlFor(v, v === 'explore' && opts?.cove ? { koy: opts.cove } : undefined))
      window.scrollTo({ top: 0 })
      track(`view:${v}`, code)
    },
    [code, urlFor],
  )

  useEffect(() => {
    const onPop = () => {
      const sp = new URL(window.location.href).searchParams
      const v = sp.get('v')
      setView(isOnboardView(v) ? v : 'home')
      setCove(sp.get('koy'))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const back = () => {
    if (window.history.state?.onboard) window.history.back()
    else navigate('home')
  }

  // ── Açılış: sayaç + çevrimdışı önbellek (service worker) ──
  useEffect(() => {
    track(code ? 'open:loc' : 'open', code)
    if (props.initialView !== 'home') track(`view:${props.initialView}`, code)
    const sw = navigator.serviceWorker
    if (sw && (process.env.NODE_ENV === 'production' || new URL(window.location.href).searchParams.get('sw') === '1')) {
      sw.register('/onboard/sw.js', { scope: '/onboard/' }).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Menüye bir kategoriden gelindiyse o başlığa kaydır.
  useEffect(() => {
    if (view !== 'menu' || !pendingCategory.current) return
    const key = pendingCategory.current
    pendingCategory.current = null
    const id = window.setTimeout(() => {
      const el = document.getElementById(`menu-cat-${key}`)
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' })
    }, 250)
    return () => window.clearTimeout(id)
  }, [view, menuKey])

  // ── Duyurular, program değişikliği, bağlantı ──
  const notices = (
    <>
      {live.live.announcements.map((a) => (
        <Notice key={a.id} tone={a.level === 'warning' ? 'warning' : 'info'}>
          <span className="flex items-start gap-2">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span data-testid="onboard-announcement">{loc(a.text)}</span>
          </span>
        </Notice>
      ))}
      {program.changed && !program.cancelled && (
        <Notice tone="warning">
          <p className="font-semibold">{t.programChanged}</p>
          {program.delayMin !== 0 && <p className="mt-0.5">{t.delayed(program.delayMin)}</p>}
          {program.routeNote && loc(program.routeNote) && <p className="mt-0.5">{loc(program.routeNote)}</p>}
        </Notice>
      )}
      {(live.offline || live.stale) && (
        <Notice
          tone="warning"
          action={
            <button type="button" onClick={() => void live.refresh()} className="inline-flex shrink-0 items-center gap-1 text-[13.5px] font-semibold" aria-label={t.retry}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              {t.retry}
            </button>
          }
        >
          <span className="flex items-start gap-2" data-testid="onboard-stale">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span suppressHydrationWarning>{live.offline ? t.offline : t.stale(istanbulClock(live.fetchedAt + live.offsetMs))}</span>
          </span>
        </Notice>
      )}
    </>
  )
  const hasNotices = live.live.announcements.length > 0 || (program.changed && !program.cancelled) || live.offline || live.stale

  // ── Ana ekran verileri ──
  const phase = content.phases[tour.phase]
  const heroImage = useMemo(() => {
    const s = program.stops
    const pick = tour.mode === 'atStop' ? s[tour.index] : tour.mode === 'cruising' && tour.nextIndex != null ? s[tour.nextIndex] : null
    return pick?.imageUrl ?? content.boatImageUrl ?? s.find((x) => x.imageUrl)?.imageUrl ?? null
  }, [program.stops, tour.mode, tour.index, tour.nextIndex, content.boatImageUrl])

  const soldOut = useMemo(() => new Set(ordering?.soldOut ?? []), [ordering?.soldOut])
  const availableIds = useMemo(() => new Set(menuItems.filter((i) => i.inStock && !soldOut.has(i._id)).map((i) => i._id)), [menuItems, soldOut])
  const suggestions = useMemo(() => {
    if (!orderingOpen) return []
    const cats = phase.menuCategories
    return menuItems
      .filter((i) => cats.includes(i.category) && availableIds.has(i._id))
      .sort((a, b) => cats.indexOf(a.category) - cats.indexOf(b.category) || (a.featuredRank ?? 99) - (b.featuredRank ?? 99))
      .slice(0, 8)
  }, [orderingOpen, phase.menuCategories, menuItems, availableIds])

  // Menü kategorileri: bu saat için önerilenler önde, sonra menüdeki sıra; görsel her kategorinin öne çıkan ürününden.
  const menuCategories = useMemo<MenuCategoryTile[]>(() => {
    const ui = getMenuPageUi(locale)
    const keys = Object.keys(ui.categories) as MenuCategoryKey[]
    const first = phase.menuCategories.filter((k): k is MenuCategoryKey => (keys as string[]).includes(k))
    const ordered = [...first, ...keys.filter((k) => !first.includes(k))]
    return ordered.flatMap((key) => {
      const items = menuItems.filter((i) => i.category === key)
      if (items.length === 0) return []
      const pic = items.filter((i) => i.imageUrl).sort((a, b) => (a.featuredRank ?? 99) - (b.featuredRank ?? 99))[0]
      return [{ key, label: ui.categories[key], count: items.length, imageUrl: pic?.imageUrl ?? null, imageFit: pic?.imageFit, imageColor: pic?.imageColor }]
    })
  }, [locale, phase.menuCategories, menuItems])

  const promos = content.promos.filter((p) => p.enabled && (p.key !== 'campaign' || loc(p.body)))

  const openPromo = (p: Promo) => {
    track(`promo:${p.key}`, code)
    if (p.key === 'upgrade') {
      if (code && conciergeServices.includes('help')) {
        setPreset({ service: 'help', note: locale === 'en' ? 'I’d like to ask about upgrading to Premium / First Class.' : 'Premium / First Class’a geçiş hakkında bilgi almak istiyorum.' })
        navigate('concierge')
      } else navigate('help')
      return
    }
    if (!p.href) return
    const href = p.href.startsWith('/') && locale === 'en' ? withLocalePath('en', p.href) : p.href
    window.open(href, '_blank', 'noopener')
  }

  const onCta = (c: CtaKey) => {
    if (c === 'yacht') {
      const y = content.promos.find((p) => p.key === 'yacht')
      if (y) openPromo(y)
      return
    }
    navigate(c)
  }

  const routeSlugs = program.stops.map((s) => s.coveSlug).filter((s): s is string => !!s)
  const currentSlug = tour.mode === 'atStop' ? program.stops[tour.index]?.coveSlug ?? null : null
  const nextSlug = tour.nextIndex != null && tour.mode !== 'after' ? program.stops[tour.nextIndex]?.coveSlug ?? null : null

  const qrText = getQrCustomerText(locale)
  const title = (v: OnboardView) => (v === 'home' ? '' : t.views[v as keyof typeof t.views])

  let body: React.ReactNode
  switch (view) {
    case 'home':
      body = (
        <HomeView
          locale={locale}
          t={t}
          loc={loc}
          content={content}
          program={program}
          tour={tour}
          nowMs={now}
          location={location}
          phase={phase}
          heroImage={heroImage}
          notices={hasNotices ? notices : null}
          suggestions={suggestions}
          menuCategories={menuCategories}
          ordering={orderingOpen}
          promos={promos}
          onNavigate={navigate}
          onCta={onCta}
          onPromo={openPromo}
          badges={{}}
        />
      )
      break
    case 'menu':
      body =
        code && location && ordering ? (
          <div className="bg-white" key={menuKey}>
            <QrOrderApp
              code={code}
              locale={locale}
              locationName={location.name}
              items={menuItems}
              soldOutIds={ordering.soldOut}
              initialOpen={ordering.open}
              closedMessage={ordering.message}
              paymentFailed={props.paymentFailed}
              embedded={{ bottomOffset: NAV_OFFSET_CSS }}
            />
          </div>
        ) : (
          <div className="bg-white" key={menuKey}>
            <MenuPageClient
              items={menuItems}
              locale={locale}
              ordering={{
                quantities: {},
                onChange: () => {},
                enabled: false,
                maxQty: 0,
                labels: { add: qrText.add, increase: qrText.increase, decrease: qrText.decrease },
                bottomOffset: NAV_OFFSET_CSS,
                top: (
                  <div className="mx-auto max-w-3xl px-4 pb-4 pt-4 sm:px-6">
                    <Notice>{t.generalAccess}</Notice>
                  </div>
                ),
              }}
            />
          </div>
        )
      break
    case 'program':
      body = (
        <ProgramView
          program={program}
          tour={tour}
          nowMs={now}
          locale={locale}
          t={t}
          loc={loc}
          tourTitle={loc(content.tourTitle)}
          boardingTime={content.boardingTime}
          meetingPoint={content.meetingPoint}
          notices={hasNotices ? <div className="mb-4 space-y-2.5">{notices}</div> : null}
          onOpenCove={(slug) => navigate('explore', { cove: slug })}
        />
      )
      break
    case 'concierge':
      body = (
        <ConciergeView
          code={code}
          locationName={location?.name ?? null}
          services={conciergeServices}
          locale={locale}
          t={t}
          loc={loc}
          emergency={content.emergency}
          preset={preset}
          onPresetUsed={() => setPreset(null)}
        />
      )
      break
    case 'orders':
      body = <OrdersView code={code} locale={locale} t={t} orderingOpen={orderingOpen} availableIds={availableIds} onReorder={() => navigate('menu')} />
      break
    case 'explore':
      body = (
        <ExploreView
          coves={content.coves}
          t={t}
          loc={loc}
          locale={locale}
          currentSlug={currentSlug}
          nextSlug={nextSlug}
          routeSlugs={routeSlugs}
          selected={cove}
          onSelect={(slug) => {
            setCove(slug)
            window.history.pushState({ onboard: true }, '', urlFor('explore', slug ? { koy: slug } : undefined))
            window.scrollTo({ top: 0 })
          }}
        />
      )
      break
    case 'guide':
      body = <GuideView items={content.guide} t={t} loc={loc} boatName={content.boatName} boatImageUrl={content.boatImageUrl} />
      break
    case 'wifi':
      body = <WifiView wifi={content.wifi} t={t} loc={loc} code={code} />
      break
    case 'help':
      body = (
        <HelpView
          faqs={content.faqs}
          t={t}
          loc={loc}
          contact={content.contact}
          emergency={content.emergency}
          canRequestHelp={!!code && conciergeServices.includes('help')}
          onRequestHelp={() => {
            setPreset({ service: 'help', note: '' })
            navigate('concierge')
          }}
        />
      )
      break
    case 'feedback':
      body = <FeedbackView t={t} locale={locale} code={code} links={content.links} day={program.day} />
      break
  }

  return (
    <div lang={locale} className="min-h-[100dvh]" style={{ paddingBottom: `calc(${NAV_H}px + env(safe-area-inset-bottom))` }}>
      {view !== 'home' && view !== 'menu' && (
        <ViewHeader
          title={view === 'explore' && cove ? t.views.explore : title(view)}
          onBack={view === 'explore' && cove ? () => back() : back}
          backLabel={t.back}
        />
      )}
      {/* Menüde animasyon yok: transform, sabit sepet çubuğunun konumunu bozar. */}
      <main key={view} className={view === 'menu' ? '' : 'animate-[onboardIn_.25s_ease-out] motion-reduce:animate-none'}>
        {body}
      </main>
      <BottomNav active={view} t={t} onNavigate={navigate} />
    </div>
  )
}
