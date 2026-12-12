'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight, Loader2, Lock, MapPin, ShoppingBag, StickyNote, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MenuPageClient from '@/components/menu/MenuPageClient'
import type { MenuItemCard } from '@/lib/menu/types'
import { QR_LIMITS } from '@/lib/qrMenu/config'
import { formatQrPrice, getQrCustomerText } from '@/lib/qrMenu/customerText'
import type { QrCustomerOrder } from '@/lib/qrMenu/types'
import { submitNestpayForm } from '@/lib/nestpay/submitPaymentForm'
import { onboardOrderPath } from '@/lib/onboard/paths'
import { QrTopBar } from './QrShell'
import {
  cartSignature,
  loadCart,
  loadOrderRefs,
  loadPending,
  newClientKey,
  saveCart,
  savePending,
  type PendingOrder,
  type StoredCart,
  type StoredOrderRef,
} from './storage'

const PRIMARY = 'var(--primary, #2168b8)'
const INK = 'var(--secondary, #131719)'
const STATE_REFRESH_MS = 60_000

type Props = {
  code: string
  locale: 'tr' | 'en'
  locationName: string
  items: MenuItemCard[]
  soldOutIds: string[]
  initialOpen: boolean
  closedMessage: string | null
  paymentFailed: boolean
  /** Poseidon Onboard içinde: üst çubuk yok, sabit çubuk alt menünün üstünde. */
  embedded?: { bottomOffset: string }
}

type Sheet = null | 'cart' | 'summary'
type MyOrder = StoredOrderRef & { status?: QrCustomerOrder['status']; paymentStatus?: QrCustomerOrder['paymentStatus'] }
type Summary = { orderId: string; token: string; order: QrCustomerOrder; priceChanged: boolean }

export default function QrOrderApp({ code, locale, locationName, items, soldOutIds, initialOpen, closedMessage, paymentFailed, embedded }: Props) {
  const t = getQrCustomerText(locale)
  const price = useCallback((n: number) => formatQrPrice(n, t.numberLocale), [t.numberLocale])

  const [cart, setCart] = useState<StoredCart>({ lines: {}, note: '', at: 0 })
  const [hydrated, setHydrated] = useState(false)
  const [soldOut, setSoldOut] = useState<Set<string>>(() => new Set(soldOutIds))
  const [open, setOpen] = useState(initialOpen)
  const [message, setMessage] = useState(closedMessage)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [busy, setBusy] = useState<null | 'create' | 'pay'>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(paymentFailed ? t.paymentFailed : null)
  const [noteOpen, setNoteOpen] = useState<Record<string, boolean>>({})
  const [myOrders, setMyOrders] = useState<MyOrder[]>([])

  const byId = useMemo(() => new Map(items.map((i) => [i._id, i])), [items])
  const menuItems = useMemo(
    () => items.map((i) => (soldOut.has(i._id) && i.inStock ? { ...i, inStock: false } : i)),
    [items, soldOut],
  )
  const available = useCallback((id: string) => {
    const it = byId.get(id)
    return Boolean(it && it.inStock && !soldOut.has(id))
  }, [byId, soldOut])

  // ---- Sepeti yükle / kaydet ----
  useEffect(() => {
    setCart(loadCart(code))
    setHydrated(true)
    if (paymentFailed && typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.delete('odeme')
      window.history.replaceState(null, '', url.toString())
    }
  }, [code, paymentFailed])

  useEffect(() => {
    if (hydrated) saveCart(code, cart)
  }, [cart, code, hydrated])

  // Menüde artık olmayan ya da tükenen ürünler sepetten çıkar.
  useEffect(() => {
    if (!hydrated) return
    const gone = Object.keys(cart.lines).filter((id) => !available(id))
    if (gone.length === 0) return
    setCart((c) => {
      const lines = { ...c.lines }
      for (const id of gone) delete lines[id]
      return { ...c, lines }
    })
    setNotice(t.soldOutRemoved)
  }, [available, cart.lines, hydrated, t.soldOutRemoved])

  // ---- Sipariş alımı ve tükenen ürünler (personel bir ürünü kapatınca) ----
  const refreshState = useCallback(async () => {
    try {
      const res = await fetch(`/api/qr-menu/state?code=${encodeURIComponent(code)}`, { cache: 'no-store' })
      if (!res.ok) return
      const data = (await res.json()) as { open: boolean; message: string | null; soldOut: string[] }
      setOpen(data.open)
      setMessage(data.message)
      setSoldOut(new Set(data.soldOut))
    } catch {
      /* çevrimdışı: son bilinen durum kalır */
    }
  }, [code])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshState()
    }, STATE_REFRESH_MS)
    const onVisible = () => document.visibilityState === 'visible' && void refreshState()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refreshState)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refreshState)
    }
  }, [refreshState])

  // ---- Bu konumdan verilmiş, devam eden siparişler ----
  useEffect(() => {
    let cancelled = false
    let timer = 0
    const load = async () => {
      const refs = loadOrderRefs(code).slice(0, 4)
      if (refs.length === 0) return
      const out = await Promise.all(
        refs.map(async (r): Promise<MyOrder | null> => {
          try {
            const res = await fetch(`/api/qr-menu/orders/${r.id}?k=${encodeURIComponent(r.token)}`, { cache: 'no-store' })
            if (!res.ok) return null
            const { order } = (await res.json()) as { order: QrCustomerOrder }
            return { ...r, orderNo: order.orderNo, status: order.status, paymentStatus: order.paymentStatus }
          } catch {
            // Çevrimdışı: bilinen numarası olan siparişi durumsuz göster.
            return r.orderNo ? { ...r } : null
          }
        }),
      )
      if (cancelled) return
      const active = out.filter(
        (o): o is MyOrder =>
          !!o && o.status !== 'delivered' && o.status !== 'cancelled' && o.paymentStatus !== 'failed' && o.paymentStatus !== 'pending',
      )
      setMyOrders(active)
      if (active.length) timer = window.setTimeout(load, 20_000)
    }
    void load()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [code])

  // ---- Sepet işlemleri ----
  const setQty = useCallback((id: string, qty: number) => {
    setError(null)
    setCart((c) => {
      const lines = { ...c.lines }
      const q = Math.max(0, Math.min(QR_LIMITS.maxQtyPerLine, qty))
      if (q === 0) delete lines[id]
      else lines[id] = { qty: q, note: lines[id]?.note ?? '' }
      return { ...c, lines }
    })
  }, [])

  const setLineNote = (id: string, note: string) =>
    setCart((c) => (c.lines[id] ? { ...c, lines: { ...c.lines, [id]: { ...c.lines[id], note: note.slice(0, QR_LIMITS.lineNoteMax) } } } : c))

  const quantities = useMemo(() => Object.fromEntries(Object.entries(cart.lines).map(([id, l]) => [id, l.qty])), [cart.lines])
  const cartIds = Object.keys(cart.lines).filter((id) => byId.has(id))
  const count = cartIds.reduce((s, id) => s + cart.lines[id].qty, 0)
  const total = cartIds.reduce((s, id) => s + cart.lines[id].qty * (byId.get(id)?.price ?? 0), 0)

  // ---- Ekranlar: kaydırma kilidi, Esc ----
  useEffect(() => {
    if (!sheet) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) setSheet(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [sheet, busy])

  // ---- Sipariş oluştur → ödeme özeti ----
  const handleApiError = (status: number, data: { code?: string; error?: string; ids?: string[] }) => {
    if (data.code === 'sold_out' && Array.isArray(data.ids)) {
      setSoldOut((s) => new Set([...s, ...data.ids!]))
      setSheet('cart')
      setSummary(null)
      setError(t.soldOutRemoved)
      return
    }
    if (data.code === 'ordering_closed') {
      setOpen(false)
      if (data.error) setMessage(data.error)
      setSheet(null)
      return
    }
    setError(data.error || t.genericError)
  }

  const createOrder = async (): Promise<Summary | null> => {
    const signature = cartSignature(cart)
    const prev = loadPending(code)
    const pending: PendingOrder = prev && prev.signature === signature ? prev : { clientKey: newClientKey(), signature, createdAt: Date.now() }
    savePending(code, pending)
    const res = await fetch('/api/qr-menu/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        locale,
        clientKey: pending.clientKey,
        note: cart.note.trim() || null,
        lines: cartIds.map((id) => ({ id, qty: cart.lines[id].qty, note: cart.lines[id].note.trim() || null, price: byId.get(id)?.price })),
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      handleApiError(res.status, data)
      return null
    }
    const s: Summary = { orderId: data.orderId, token: data.token, order: data.order, priceChanged: !!data.priceChanged }
    savePending(code, { ...pending, orderId: s.orderId, token: s.token })
    return s
  }

  const goToSummary = async () => {
    if (busy) return
    setBusy('create')
    setError(null)
    try {
      const s = await createOrder()
      if (s) {
        if (s.order.paymentStatus === 'paid' || s.order.status !== 'awaiting_payment') {
          window.location.href = trackHref(s)
          return
        }
        setSummary(s)
        setSheet('summary')
      }
    } catch {
      setError(navigator.onLine ? t.genericError : t.offline)
    } finally {
      setBusy(null)
    }
  }

  const trackHref = (s: { orderId: string; token: string }) => onboardOrderPath(code, s.orderId, s.token, locale)

  const pay = async () => {
    if (!summary || busy) return
    setBusy('pay')
    setError(null)
    try {
      let current = summary
      let res = await fetch(`/api/qr-menu/orders/${current.orderId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ k: current.token }),
      })
      let data = await res.json().catch(() => ({}))
      if (res.status === 410) {
        // Ödeme süresi dolmuş: aynı sepetle yeni sipariş aç, yeniden dene.
        savePending(code, null)
        const fresh = await createOrder()
        if (!fresh) return
        current = fresh
        setSummary(fresh)
        setNotice(t.expiredRestart)
        res = await fetch(`/api/qr-menu/orders/${current.orderId}/pay`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ k: current.token }),
        })
        data = await res.json().catch(() => ({}))
      }
      if (!res.ok) {
        handleApiError(res.status, data)
        setBusy(null)
        return
      }
      if (data.alreadyPaid && data.trackPath) {
        window.location.href = `${data.trackPath}${locale === 'en' ? '&lang=en' : ''}`
        return
      }
      // Banka sayfasına gidiliyor: "yönlendiriliyor" ekranı açık kalır.
      submitNestpayForm(data.action, data.fields)
    } catch {
      setError(navigator.onLine ? t.genericError : t.offline)
      setBusy(null)
    }
  }

  const ordering = {
    quantities,
    enabled: open,
    maxQty: QR_LIMITS.maxQtyPerLine,
    labels: { add: t.add, increase: t.increase, decrease: t.decrease },
    onChange: (item: MenuItemCard, qty: number) => setQty(item._id, qty),
    bottomOffset: embedded?.bottomOffset,
    top: (
      <div className="bg-white">
        {!embedded && <QrTopBar locale={locale} label={t.langLabel} />}
        <div className={`mx-auto max-w-3xl px-4 pb-4 sm:px-6 ${embedded ? 'pt-4' : ''}`}>
          <div className="flex items-start gap-3 rounded-2xl bg-[#f2f7fc] px-4 py-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white" style={{ background: PRIMARY }}>
              <MapPin className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[#4b5d73]">{t.deliverTo}</p>
              <p className="text-[17px] font-bold leading-snug" style={{ color: INK }} data-testid="qr-location">
                {locationName}
              </p>
              <p className="mt-0.5 text-[13px] leading-snug text-[#4b5d73]">{t.deliveryNote}</p>
            </div>
          </div>
          {!open && (
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900" role="status">
              <p className="text-[14px] font-semibold">{t.closedTitle}</p>
              <p className="mt-0.5 text-[13px] leading-snug">{message || t.closedBody}</p>
            </div>
          )}
          {notice && (
            <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13.5px] text-rose-900" role="alert">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label={t.close} className="-m-1 p-1 text-rose-700">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          )}
          {myOrders.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[12px] font-medium text-zinc-500">{t.myOrders}</p>
              <ul className="space-y-1.5">
                {myOrders.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={onboardOrderPath(code, o.id, o.token, locale)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-[14px]"
                    >
                      <span className="font-semibold" style={{ color: INK }}>
                        {o.orderNo ? t.orderShort(String(o.orderNo)) : t.verifyingTitle}
                      </span>
                      <span className="flex items-center gap-1 text-[13px] text-zinc-600">
                        {o.paymentStatus === 'paid' && o.status ? myOrderStep(o.status, t.steps) : ''}
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    ),
    bottom:
      count > 0 ? (
        <button
          type="button"
          onClick={() => {
            setError(null)
            setSheet('cart')
          }}
          className="flex h-14 w-full items-center justify-between gap-3 rounded-full pl-2 pr-5 text-white shadow-[0_12px_32px_rgba(33,104,184,0.35)] transition-transform active:scale-[0.98]"
          style={{ background: PRIMARY }}
          data-testid="qr-cart-button"
        >
          <span className="flex items-center gap-2.5">
            <span className="flex h-10 min-w-10 items-center justify-center gap-1 rounded-full bg-white/20 px-2.5 text-[14px] font-bold tabular-nums">
              <ShoppingBag className="h-4 w-4" aria-hidden />
              {count}
            </span>
            <span className="text-[15px] font-semibold">{t.viewCart}</span>
          </span>
          <span className="text-[16px] font-bold tabular-nums">{price(total)}</span>
        </button>
      ) : undefined,
  }

  return (
    <>
      <MenuPageClient items={menuItems} locale={locale} ordering={ordering} />

      {sheet && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="qr-sheet-title">
          <div className="absolute inset-0 bg-[#0b1520]/55" aria-hidden onClick={() => !busy && setSheet(null)} />
          <div className="relative mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[26px] bg-white shadow-2xl sm:mb-6 sm:rounded-[26px]">
            <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3.5 sm:px-5">
              {sheet === 'summary' && (
                <button type="button" onClick={() => !busy && setSheet('cart')} className="-ml-1.5 flex h-9 w-9 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100" aria-label={t.back}>
                  <ChevronLeft className="h-5 w-5" aria-hidden />
                </button>
              )}
              <h2 id="qr-sheet-title" className="flex-1 text-[18px] font-bold" style={{ color: INK }}>
                {sheet === 'cart' ? t.cartTitle : t.summaryTitle}
              </h2>
              <button type="button" onClick={() => !busy && setSheet(null)} className="-mr-1.5 flex h-9 w-9 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100" aria-label={t.close} autoFocus>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div className="flex items-start gap-2.5 rounded-xl bg-[#f2f7fc] px-3.5 py-3">
                <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0" style={{ color: PRIMARY }} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[12px] text-[#4b5d73]">{t.deliverTo}</p>
                  <p className="text-[15px] font-semibold" style={{ color: INK }}>{locationName}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#4b5d73]">
                    <Lock className="h-3 w-3" aria-hidden />
                    {t.locationLocked}
                  </p>
                </div>
              </div>

              {sheet === 'cart' ? (
                cartIds.length === 0 ? (
                  <p className="py-10 text-center text-[14px] text-zinc-500">{t.cartEmpty}</p>
                ) : (
                  <>
                    <ul className="mt-2 divide-y divide-zinc-100">
                      {cartIds.map((id) => {
                        const it = byId.get(id)!
                        const line = cart.lines[id]
                        const showNote = noteOpen[id] || line.note.length > 0
                        return (
                          <li key={id} className="py-3.5" data-testid="qr-cart-line">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[15px] font-semibold leading-snug" style={{ color: INK }}>{it.title}</p>
                                <p className="mt-0.5 text-[13px] tabular-nums text-zinc-500">{price(it.price)}</p>
                              </div>
                              <p className="shrink-0 text-[15px] font-bold tabular-nums" style={{ color: INK }}>{price(it.price * line.qty)}</p>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => setNoteOpen((n) => ({ ...n, [id]: !showNote || !!line.note }))}
                                className="inline-flex items-center gap-1.5 text-[13px] font-medium"
                                style={{ color: PRIMARY }}
                              >
                                <StickyNote className="h-3.5 w-3.5" aria-hidden />
                                {line.note ? t.editNote : t.addNote}
                              </button>
                              <div className="flex items-center gap-2">
                                <button type="button" onClick={() => setQty(id, 0)} className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-rose-600" aria-label={`${t.remove}: ${it.title}`}>
                                  <Trash2 className="h-4 w-4" aria-hidden />
                                </button>
                                <div className="inline-flex h-9 items-center rounded-full ring-1 ring-zinc-200">
                                  <button type="button" onClick={() => setQty(id, line.qty - 1)} className="h-9 w-10 text-[18px] font-semibold text-zinc-700" aria-label={t.decrease(it.title)}>−</button>
                                  <span className="min-w-[26px] text-center text-[15px] font-bold tabular-nums">{line.qty}</span>
                                  <button type="button" onClick={() => setQty(id, line.qty + 1)} disabled={line.qty >= QR_LIMITS.maxQtyPerLine} className="h-9 w-10 text-[18px] font-semibold text-zinc-700 disabled:opacity-40" aria-label={t.increase(it.title)}>+</button>
                                </div>
                              </div>
                            </div>
                            {showNote && (
                              <input
                                type="text"
                                value={line.note}
                                onChange={(e) => setLineNote(id, e.target.value)}
                                maxLength={QR_LIMITS.lineNoteMax}
                                placeholder={t.notePlaceholder}
                                aria-label={`${t.note}: ${it.title}`}
                                className="mt-2.5 h-10 w-full rounded-xl border border-zinc-200 px-3 text-[14px] outline-none focus:border-[#2168b8] focus:ring-2 focus:ring-[#2168b8]/15"
                              />
                            )}
                          </li>
                        )
                      })}
                    </ul>
                    <label className="mt-2 block">
                      <span className="text-[13px] font-medium text-zinc-700">{t.orderNoteLabel}</span>
                      <textarea
                        value={cart.note}
                        onChange={(e) => setCart((c) => ({ ...c, note: e.target.value.slice(0, QR_LIMITS.orderNoteMax) }))}
                        rows={2}
                        maxLength={QR_LIMITS.orderNoteMax}
                        placeholder={t.orderNotePlaceholder}
                        className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px] outline-none focus:border-[#2168b8] focus:ring-2 focus:ring-[#2168b8]/15"
                      />
                    </label>
                  </>
                )
              ) : summary ? (
                <>
                  <p className="mt-4 text-[13px] text-zinc-500">{t.summaryIntro}</p>
                  {summary.priceChanged && (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">{t.priceChanged}</p>
                  )}
                  <ul className="mt-2 divide-y divide-zinc-100" data-testid="qr-summary-lines">
                    {summary.order.items.map((l, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium leading-snug" style={{ color: INK }}>
                            <span className="tabular-nums">{l.qty} ×</span> {l.title}
                          </p>
                          {l.note && <p className="mt-0.5 text-[13px] italic text-zinc-500">{l.note}</p>}
                        </div>
                        <p className="shrink-0 text-[15px] font-semibold tabular-nums">{price(l.lineTotal)}</p>
                      </li>
                    ))}
                  </ul>
                  {summary.order.note && (
                    <p className="mt-1 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-[13px] text-zinc-600">
                      <span className="font-medium text-zinc-800">{t.note}:</span> {summary.order.note}
                    </p>
                  )}
                  <p className="mt-4 flex items-start gap-2 text-[12.5px] leading-relaxed text-zinc-500">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    {t.securePayment}
                  </p>
                </>
              ) : null}

              {error && (
                <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13.5px] text-rose-900" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="border-t border-zinc-100 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3.5 sm:px-5">
              <div className="mb-3 flex items-baseline justify-between">
                <span className="text-[15px] font-medium text-zinc-600">{t.total}</span>
                <span className="text-[22px] font-bold tabular-nums" style={{ color: INK }} data-testid="qr-total">
                  {price(sheet === 'summary' && summary ? summary.order.total : total)}
                </span>
              </div>
              {sheet === 'cart' ? (
                <button
                  type="button"
                  onClick={goToSummary}
                  disabled={!open || cartIds.length === 0 || busy !== null}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white disabled:opacity-50"
                  style={{ background: PRIMARY }}
                >
                  {busy === 'create' && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
                  {busy === 'create' ? t.preparingSummary : open ? t.continueToPayment : t.closedTitle}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pay}
                  disabled={!summary || busy !== null || !open}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white disabled:opacity-50"
                  style={{ background: PRIMARY }}
                  data-testid="qr-pay"
                >
                  {busy === 'pay' ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
                  {busy === 'pay' ? t.redirecting : t.payWithCard(price(summary?.order.total ?? 0))}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function myOrderStep(status: QrCustomerOrder['status'], steps: { paid: string; preparing: string; ready: string; delivered: string }): string {
  if (status === 'preparing') return steps.preparing
  if (status === 'ready') return steps.ready
  return steps.paid
}
