'use client'

import Image from 'next/image'
import { Minus, Plus, Search, X, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getMenuPageUi, type MenuCategoryKey, type MenuPageUi } from '@/lib/i18n/menuPageUi'
import { MENU_CATEGORIES, MENU_HERO, type MenuCategoryVisual } from '@/lib/menu/menuCategories'
import { normalizeMenuText } from '@/lib/menu/menuText'
import { MOBILE_BOTTOM_CTA_BAR_ID } from '@/lib/mobileBottomCtaBarId'
import type { MenuItemCard } from '@/lib/menu/types'

export type { MenuItemCard }

/**
 * page: /menu sayfası (pencere kayar, sitenin sabit header'ı var).
 * modal: bar menüsü popup'ı (bileşen kendi kaydırma alanıdır).
 */
type Variant = 'page' | 'modal'

type Group = MenuCategoryVisual & { title: string; items: MenuItemCard[] }

/**
 * QR menüden sipariş modu (Poseidon Onboard: /onboard/<kod>). Verilmezse menü yalnızca görüntülenir
 * (/menu, bar popup'ı).
 */
export type MenuOrdering = {
  /** Ürün id → sepetteki adet. */
  quantities: Record<string, number>
  onChange: (item: MenuItemCard, qty: number) => void
  /** Sipariş alımı açık mı (kapalıyken menü yine görünür, ekle düğmesi çıkmaz). */
  enabled: boolean
  maxQty: number
  labels: { add: string; increase: (title: string) => string; decrease: (title: string) => string }
  /** Fotoğraflı girişin üstünde (konum bandı). */
  top?: ReactNode
  /** Alttaki sabit çubukta arama kutusunun üstünde (sepet düğmesi). */
  bottom?: ReactNode
  /** Sabit çubuk ekranın altından bu kadar yukarıda durur (portalın alt menüsü; CSS uzunluğu). */
  bottomOffset?: string
}

const PRIMARY = 'var(--primary, #2168b8)'
const INK = 'var(--secondary, #131719)'
const HIDE_SCROLLBAR = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

function formatPrice(price: number, numberLocale: string): string {
  return new Intl.NumberFormat(numberLocale, { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(price)
}

function scrollBehavior(): ScrollBehavior {
  if (typeof window === 'undefined') return 'auto'
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

export default function MenuPageClient({
  items,
  locale = 'tr',
  variant = 'page',
  titleId,
  ordering,
}: {
  items: MenuItemCard[]
  locale?: SiteLocale
  variant?: Variant
  /** Başlığın id'si (popup'ta aria-labelledby için). */
  titleId?: string
  ordering?: MenuOrdering
}) {
  const ui = getMenuPageUi(locale)
  const inModal = variant === 'modal'
  // Popup sayfanın kendi H1'inin altında açılır: başlık seviyeleri bir kademe aşağı.
  const H1 = inModal ? 'h2' : 'h1'
  const H2 = inModal ? 'h3' : 'h2'
  const H3 = inModal ? 'h4' : 'h3'

  const rootRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const chipNavRef = useRef<HTMLElement>(null)
  const resultsRef = useRef<HTMLElement>(null)
  const sectionEls = useRef(new Map<string, HTMLElement>())
  const rowEls = useRef(new Map<string, HTMLElement>())
  const lockUntil = useRef(0)
  const inputId = useId()

  const [query, setQuery] = useState('')
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)

  const groups: Group[] = useMemo(
    () =>
      MENU_CATEGORIES.map((c) => ({ ...c, title: ui.categories[c.key], items: items.filter((i) => i.category === c.key) })).filter(
        (g) => g.items.length > 0,
      ),
    [items, ui],
  )
  const iconFor = useCallback(
    (category: string): LucideIcon => MENU_CATEGORIES.find((c) => c.key === category)?.Icon ?? MENU_CATEGORIES[0].Icon,
    [],
  )

  const featured = useMemo(
    () =>
      items
        .filter((i) => i.featuredRank != null && i.inStock && i.imageUrl && i.imageFit === 'cover')
        .sort((a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0)),
    [items],
  )

  const needle = normalizeMenuText(query.trim())
  const searching = needle.length > 0
  const results = useMemo(() => {
    if (!needle) return []
    return items.filter((i) =>
      normalizeMenuText(`${i.title} ${i.description ?? ''} ${ui.categories[i.category as MenuCategoryKey] ?? ''}`).includes(needle),
    )
  }, [items, needle, ui])

  // ---- Kaydırma yardımcıları (pencere ya da popup içi) ----
  const viewportTop = useCallback(() => (inModal ? (rootRef.current?.getBoundingClientRect().top ?? 0) : 0), [inModal])
  const stickyBottom = useCallback(() => {
    let header = 0
    if (!inModal) {
      const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-h'))
      header = Number.isFinite(v) ? v : 0
    }
    return header + (chipsRef.current?.offsetHeight ?? 0)
  }, [inModal])
  const scrollToEl = useCallback(
    (el: HTMLElement, gap = 0) => {
      const delta = el.getBoundingClientRect().top - viewportTop() - stickyBottom() - gap
      const opts: ScrollToOptions = { top: delta, behavior: scrollBehavior() }
      if (inModal) rootRef.current?.scrollBy(opts)
      else window.scrollBy(opts)
    },
    [inModal, stickyBottom, viewportTop],
  )

  const jumpToCategory = useCallback(
    (key: string) => {
      const el = sectionEls.current.get(key)
      if (!el) return
      lockUntil.current = Date.now() + 900
      setActiveKey(key)
      scrollToEl(el)
    },
    [scrollToEl],
  )

  const jumpToItem = useCallback(
    (item: MenuItemCard) => {
      const el = rowEls.current.get(item._id)
      if (!el) return
      lockUntil.current = Date.now() + 900
      setActiveKey(item.category)
      scrollToEl(el, 16)
      setFlashId(item._id)
    },
    [scrollToEl],
  )

  useEffect(() => {
    if (!flashId) return
    const t = window.setTimeout(() => setFlashId(null), 1600)
    return () => window.clearTimeout(t)
  }, [flashId])

  // Hangi kategorideyiz: başlığı yapışkan çiplerin altına gelen son bölüm.
  useEffect(() => {
    if (searching) return
    const target: HTMLElement | Window | null = inModal ? rootRef.current : window
    if (!target) return
    let raf = 0
    const update = () => {
      raf = 0
      if (Date.now() < lockUntil.current) return
      const line = viewportTop() + stickyBottom() + 24
      let current: string | null = null
      for (const g of groups) {
        const el = sectionEls.current.get(g.key)
        if (el && el.getBoundingClientRect().top <= line) current = g.key
      }
      setActiveKey(current)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    target.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      target.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [groups, inModal, searching, stickyBottom, viewportTop])

  const currentKey = activeKey ?? groups[0]?.key ?? null

  // Aktif çip yatay şeritte görünür kalsın.
  useEffect(() => {
    const nav = chipNavRef.current
    const chip = nav?.querySelector<HTMLElement>(`[data-chip="${currentKey}"]`)
    if (!nav || !chip) return
    const left = chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2
    nav.scrollTo({ left: Math.max(0, left), behavior: scrollBehavior() })
  }, [currentKey])

  // Aramaya başlayınca sonuçlar görünür olsun.
  useEffect(() => {
    if (searching && resultsRef.current) scrollToEl(resultsRef.current, 8)
    // Yalnızca arama açılıp kapandığında; her tuşta kaydırma yok.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching])

  const price = (n: number) => formatPrice(n, ui.numberLocale)

  const row = (item: MenuItemCard, showCategory: boolean) => (
    <MenuRow
      key={item._id}
      item={item}
      ui={ui}
      H3={H3}
      price={price(item.price)}
      Icon={iconFor(item.category)}
      categoryTitle={showCategory ? (ui.categories[item.category as MenuCategoryKey] ?? null) : null}
      flash={flashId === item._id}
      ordering={ordering}
      rowRef={(el) => {
        if (showCategory) return
        if (el) rowEls.current.set(item._id, el)
        else rowEls.current.delete(item._id)
      }}
    />
  )

  return (
    <div
      ref={rootRef}
      lang={locale}
      className={inModal ? 'relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white' : 'bg-white'}
    >
      {ordering?.top}

      {/* ---- Giriş: fotoğraf + kategori kutuları ---- */}
      <section className="relative isolate overflow-hidden" style={{ background: MENU_HERO.color }}>
        <Image
          src={MENU_HERO.src}
          alt=""
          fill
          priority={!inModal}
          sizes="100vw"
          className="-z-10 object-cover"
          style={{ objectPosition: 'center 72%' }}
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{ background: 'linear-gradient(180deg, rgba(7,20,36,.74) 0%, rgba(7,20,36,.52) 45%, rgba(7,20,36,.84) 100%)' }}
        />
        <div className="mx-auto max-w-3xl px-4 pb-9 pt-10 sm:px-6 sm:pb-12 sm:pt-14">
          <p className="text-center text-[11px] font-semibold tracking-[0.32em] text-white/70">{ui.eyebrow}</p>
          <H1 id={titleId} className="mt-3 text-center text-[length:var(--fs-page-title)] font-bold leading-tight text-white">
            {ui.pageTitle}
          </H1>
          <p className="mx-auto mt-2 max-w-md text-center text-[15px] leading-relaxed text-white/80">{ui.pageIntro}</p>

          {groups.length > 0 ? (
            <ul aria-label={ui.categoriesAriaLabel} className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {groups.map((g, idx) => {
                const wide = groups.length % 2 === 1 && idx === groups.length - 1
                return (
                  <li key={g.key} className={wide ? 'col-span-2 sm:col-span-1' : undefined}>
                    <button
                      type="button"
                      onClick={() => jumpToCategory(g.key)}
                      className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/[0.08] px-3 py-5 text-center text-white backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white/[0.15] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:py-6"
                    >
                      <g.Icon className="h-7 w-7" strokeWidth={1.5} aria-hidden />
                      <span className="mt-3 text-[12px] font-semibold uppercase leading-snug tracking-[0.16em]">{g.title}</span>
                      <span className="mt-1 text-[11.5px] text-white/65">{ui.itemCount(g.items.length)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-8 text-center text-sm text-white/75">{ui.emptyMenu}</p>
          )}
        </div>
      </section>

      {searching ? (
        /* ---- Arama sonuçları ---- */
        <section ref={resultsRef} aria-live="polite" className="mx-auto max-w-3xl px-2 pt-6 sm:px-6">
          <p className="px-3 text-[13px] text-zinc-500">
            {results.length > 0 ? ui.resultsCount(results.length) : ui.noResults(query.trim())}
          </p>
          {results.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-[22px] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.07)] ring-1 ring-zinc-100">
              <ul>{results.map((item) => row(item, true))}</ul>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* ---- Öne çıkanlar ---- */}
          {featured.length >= 2 && (
            <section className="mx-auto max-w-3xl pt-8 sm:pt-10">
              <H2 className="px-4 text-[22px] font-bold sm:px-6" style={{ color: INK }}>
                {ui.featuredTitle}
              </H2>
              <div className={`mt-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:scroll-px-6 sm:px-6 ${HIDE_SCROLLBAR}`}>
                {featured.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => jumpToItem(item)}
                    className="group relative aspect-[4/5] w-[44%] shrink-0 snap-start overflow-hidden rounded-2xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:w-[188px]"
                    style={{ background: item.imageColor ?? '#e5e7eb', outlineColor: PRIMARY }}
                  >
                    <Image
                      src={item.imageUrl as string}
                      alt=""
                      fill
                      sizes="(min-width: 640px) 188px, 44vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <span className="absolute inset-x-0 bottom-0 p-3">
                      <span className="block text-[15px] font-semibold leading-snug text-white">{item.title}</span>
                      <span className="mt-0.5 block text-[13px] font-medium text-white/85">{price(item.price)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* ---- Yapışkan kategori çipleri ---- */}
          {groups.length > 0 && (
            <div
              ref={chipsRef}
              className="sticky z-20 mt-7 border-b border-zinc-100 bg-white/90 backdrop-blur-md"
              style={{ top: inModal ? 0 : 'var(--site-header-h, 0px)' }}
            >
              <nav
                ref={chipNavRef}
                aria-label={ui.categoriesAriaLabel}
                className={`relative overflow-x-auto py-3 pl-4 sm:pl-6 ${
                  // Popup'ta şerit sağ üstteki kapat düğmesinin solunda biter (çiplerin üstüne binmesin).
                  inModal ? 'mr-12 pr-2' : 'mx-auto max-w-3xl pr-4 sm:pr-6 lg:max-w-5xl'
                } ${HIDE_SCROLLBAR}`}
              >
                {/* w-max + mx-auto: çipler sığıyorsa ortalanır, sığmıyorsa baştan itibaren kaydırılır. */}
                <div className="mx-auto flex w-max gap-2">
                  {groups.map((g) => {
                    const on = g.key === currentKey
                    return (
                      <button
                        key={g.key}
                        type="button"
                        data-chip={g.key}
                        aria-current={on ? 'true' : undefined}
                        onClick={() => jumpToCategory(g.key)}
                        className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                          on ? 'text-white shadow-[0_4px_12px_rgba(33,104,184,0.28)]' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                        style={on ? { background: PRIMARY } : undefined}
                      >
                        <g.Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                        {g.title}
                      </button>
                    )
                  })}
                </div>
              </nav>
            </div>
          )}

          {/* ---- Kategoriler: fotoğraflı başlık + ürün listesi ---- */}
          {groups.map((g) => (
            <section
              key={g.key}
              ref={(el) => {
                if (el) sectionEls.current.set(g.key, el)
                else sectionEls.current.delete(g.key)
              }}
              aria-labelledby={`menu-cat-${g.key}`}
              className="mx-auto max-w-3xl pt-6 sm:px-6 sm:pt-8"
            >
              <div className="relative h-[200px] overflow-hidden sm:h-[230px] sm:rounded-3xl" style={{ background: g.color }}>
                <Image src={g.banner} alt="" fill sizes="(min-width: 768px) 720px, 100vw" className="object-cover" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/5" />
                <div className="absolute inset-x-0 bottom-0 px-5 pb-11 text-white sm:px-7 sm:pb-12">
                  <div className="flex items-center gap-3">
                    <g.Icon className="h-8 w-8 shrink-0" strokeWidth={1.5} aria-hidden />
                    <H2 id={`menu-cat-${g.key}`} className="text-[length:var(--fs-section-title)] font-bold leading-none">
                      {g.title}
                    </H2>
                  </div>
                  <p className="mt-2.5 text-[13px] text-white/75">{ui.itemCount(g.items.length)}</p>
                </div>
              </div>
              <div className="relative mx-2 -mt-7 overflow-hidden rounded-[22px] bg-white shadow-[0_8px_28px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.04] sm:mx-4">
                <ul>{g.items.map((item) => row(item, false))}</ul>
              </div>
            </section>
          ))}
        </>
      )}

      {/* ---- Arama çubuğu (altta sabit) ---- */}
      <div
        className={
          inModal ? 'pointer-events-none sticky bottom-0 z-30 mt-4' : 'pointer-events-none fixed inset-x-0 bottom-0 z-30'
        }
        style={!inModal && ordering?.bottomOffset ? { bottom: ordering.bottomOffset } : undefined}
      >
        <div
          className={`mx-auto max-w-3xl px-4 pt-3 sm:px-6 ${ordering?.bottomOffset ? 'pb-3' : 'pb-[max(14px,env(safe-area-inset-bottom))] sm:pb-5'}`}
        >
          {ordering?.bottom && <div className="pointer-events-auto mb-2.5">{ordering.bottom}</div>}
          <form
            // Sayfada: mobilde WhatsApp / asistan düğmeleri bu çubuğun üstüne çıkar (useFloatingButtonState).
            id={inModal ? undefined : MOBILE_BOTTOM_CTA_BAR_ID}
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              ;(e.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur()
            }}
            className="pointer-events-auto flex h-14 items-center gap-1.5 rounded-full bg-white pl-5 pr-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.18)] ring-1 ring-black/[0.06] transition-shadow focus-within:ring-2 focus-within:ring-[#2168b8]/45"
          >
            <label htmlFor={inputId} className="sr-only">
              {ui.searchLabel}
            </label>
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) {
                  e.stopPropagation()
                  setQuery('')
                }
              }}
              enterKeyHint="search"
              autoComplete="off"
              placeholder={ui.searchPlaceholder}
              className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={ui.clearSearch}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
            <button
              type="submit"
              aria-label={ui.searchLabel}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: PRIMARY }}
            >
              <Search className="h-5 w-5" strokeWidth={2.25} aria-hidden />
            </button>
          </form>
        </div>
      </div>

      {/* Sabit arama çubuğu son ürünü örtmesin. */}
      {!inModal && <div aria-hidden className={ordering?.bottom ? 'h-44' : 'h-28'} style={ordering?.bottomOffset ? { marginBottom: ordering.bottomOffset } : undefined} />}
    </div>
  )
}

function MenuRow({
  item,
  ui,
  H3,
  price,
  Icon,
  categoryTitle,
  flash,
  ordering,
  rowRef,
}: {
  item: MenuItemCard
  ui: MenuPageUi
  H3: 'h3' | 'h4'
  price: string
  Icon: LucideIcon
  categoryTitle: string | null
  flash: boolean
  ordering?: MenuOrdering
  rowRef: (el: HTMLLIElement | null) => void
}) {
  const cover = item.imageFit === 'cover'
  const qty = ordering?.quantities[item._id] ?? 0
  const canOrder = Boolean(ordering?.enabled && item.inStock)
  return (
    <li ref={rowRef} className="border-t border-zinc-100 first:border-t-0">
      <article
        className="flex items-center gap-3.5 px-4 py-3.5 transition-colors duration-700 sm:px-5"
        style={flash ? { background: '#eaf3fc' } : undefined}
      >
        <div
          className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl"
          style={{ background: cover ? (item.imageColor ?? '#eef2f6') : '#f3f5f8' }}
        >
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt=""
              fill
              sizes="72px"
              className={cover ? 'object-cover' : 'object-contain p-1.5 mix-blend-multiply'}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-zinc-300">
              <Icon className="h-7 w-7" strokeWidth={1.5} aria-hidden />
            </div>
          )}
          {!item.inStock && <div aria-hidden className="absolute inset-0 bg-white/55" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <H3 className="text-[15px] font-semibold leading-snug" style={{ color: INK }}>
              {item.title}
            </H3>
            <span
              className="shrink-0 text-[15px] font-bold tabular-nums leading-snug"
              style={{ color: item.inStock ? PRIMARY : '#a1a1aa' }}
            >
              {price}
            </span>
          </div>
          {categoryTitle && <p className="mt-0.5 text-[12px] text-zinc-500">{categoryTitle}</p>}
          {item.description && (
            <p className="mt-1 line-clamp-2 text-[13px] italic leading-relaxed text-zinc-500">{item.description}</p>
          )}
          {!item.inStock && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              {ui.outOfStock}
            </p>
          )}
          {ordering && canOrder && (
            <div className="mt-2.5 flex justify-end">
              {qty === 0 ? (
                <button
                  type="button"
                  onClick={() => ordering.onChange(item, 1)}
                  aria-label={`${ordering.labels.add}: ${item.title}`}
                  data-testid="qr-add"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-white transition-transform active:scale-95"
                  style={{ background: PRIMARY }}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                  {ordering.labels.add}
                </button>
              ) : (
                <div className="inline-flex h-9 items-center rounded-full ring-1 ring-zinc-200">
                  <button
                    type="button"
                    onClick={() => ordering.onChange(item, qty - 1)}
                    aria-label={ordering.labels.decrease(item.title)}
                    className="flex h-9 w-10 items-center justify-center rounded-l-full text-zinc-700 active:bg-zinc-100"
                  >
                    <Minus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                  </button>
                  <span className="min-w-[28px] text-center text-[15px] font-bold tabular-nums" style={{ color: INK }} aria-live="polite">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => ordering.onChange(item, qty + 1)}
                    disabled={qty >= ordering.maxQty}
                    aria-label={ordering.labels.increase(item.title)}
                    className="flex h-9 w-10 items-center justify-center rounded-r-full text-white disabled:opacity-40"
                    style={{ background: PRIMARY }}
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    </li>
  )
}
