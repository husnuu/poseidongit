'use client'

import Link from 'next/link'
import { Check, CircleX, Copy, Loader2, MapPin, Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { QR_POLL_CUSTOMER_MS } from '@/lib/qrMenu/config'
import { formatQrPrice, getQrCustomerText } from '@/lib/qrMenu/customerText'
import type { QrCustomerOrder } from '@/lib/qrMenu/types'
import { onboardPath } from '@/lib/onboard/paths'
import { QrTopBar } from './QrShell'
import { clearCartIfPaid, rememberOrder } from './storage'

const PRIMARY = 'var(--primary, #2168b8)'
const INK = 'var(--secondary, #131719)'

function timeOf(iso: string | null, locale: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
}

export default function QrTrackApp({
  code,
  token,
  locale,
  initial,
  embedded = false,
}: {
  code: string
  token: string
  locale: 'tr' | 'en'
  initial: QrCustomerOrder
  /** Poseidon Onboard içinde: üst çubuğu portal çizer. */
  embedded?: boolean
}) {
  const t = getQrCustomerText(locale)
  const price = (n: number) => formatQrPrice(n, t.numberLocale)
  const [order, setOrder] = useState(initial)
  const [offline, setOffline] = useState(false)
  const [copied, setCopied] = useState(false)
  const firstSeen = useRef(Date.now())

  const terminal = order.status === 'delivered' || order.status === 'cancelled' || order.paymentStatus === 'failed'

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/qr-menu/orders/${order.id}?k=${encodeURIComponent(token)}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as { order: QrCustomerOrder }
      setOrder(data.order)
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }, [order.id, token])

  // Canlı durum: birkaç saniyede bir sorulur; sekme arka plandayken durur, öne gelince hemen yenilenir.
  useEffect(() => {
    if (terminal) return
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, QR_POLL_CUSTOMER_MS)
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
    }
  }, [refresh, terminal])

  useEffect(() => {
    rememberOrder({ id: order.id, token, code, at: Date.parse(order.createdAt) || Date.now(), orderNo: order.orderNo })
    if (order.paymentStatus === 'paid' || order.paymentStatus === 'unverified') clearCartIfPaid(code, order.id)
  }, [code, order.id, order.createdAt, order.orderNo, order.paymentStatus, token])

  const menuHref = onboardPath(code, { view: 'menu', lang: locale })

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* pano izni yok */
    }
  }

  const paid = order.paymentStatus === 'paid'
  const verifying = order.paymentStatus === 'pending' || order.paymentStatus === 'unverified'
  const longWait = verifying && (order.paymentStatus === 'unverified' || Date.now() - firstSeen.current > 90_000)

  const steps = [
    { key: 'paid', label: t.steps.paid, at: order.paidAt, done: paid },
    { key: 'preparing', label: t.steps.preparing, at: order.preparingAt, done: ['preparing', 'ready', 'delivered'].includes(order.status) },
    { key: 'ready', label: t.steps.ready, at: order.readyAt, done: ['ready', 'delivered'].includes(order.status) },
    { key: 'delivered', label: t.steps.delivered, at: order.deliveredAt, done: order.status === 'delivered' },
  ]
  const currentIdx = steps.reduce((acc, s, i) => (s.done ? i : acc), -1)

  return (
    <div className={embedded ? 'bg-white pb-8' : 'min-h-[100dvh] bg-white pb-12'}>
      {!embedded && <QrTopBar locale={locale} label={t.langLabel} />}
      <main className="mx-auto max-w-xl px-4 pt-4 sm:px-6" aria-live="polite">
        {order.paymentStatus === 'failed' ? (
          <section className="pt-8 text-center">
            <CircleX className="mx-auto h-14 w-14 text-rose-500" aria-hidden />
            <h1 className="mt-4 text-[24px] font-bold" style={{ color: INK }}>{t.failedTitle}</h1>
            <p className="mt-2 text-[15px] text-zinc-600">{t.failedBody}</p>
            <Link href={menuHref} className="mt-8 inline-flex h-12 items-center rounded-full px-6 text-[15px] font-semibold text-white" style={{ background: PRIMARY }}>
              {t.backToMenu}
            </Link>
          </section>
        ) : verifying ? (
          <section className="pt-8 text-center">
            <Loader2 className="mx-auto h-12 w-12 animate-spin" style={{ color: PRIMARY }} aria-hidden />
            <h1 className="mt-4 text-[22px] font-bold" style={{ color: INK }}>{t.verifyingTitle}</h1>
            <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-zinc-600">{longWait ? t.verifyingLong : t.verifyingBody}</p>
          </section>
        ) : (
          <>
            <section className="text-center">
              <span
                className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${order.status === 'cancelled' ? 'bg-rose-50 text-rose-500' : 'text-white'}`}
                style={order.status === 'cancelled' ? undefined : { background: order.status === 'delivered' ? '#0f9d58' : PRIMARY }}
              >
                {order.status === 'cancelled' ? <CircleX className="h-8 w-8" aria-hidden /> : <Check className="h-8 w-8" strokeWidth={2.75} aria-hidden />}
              </span>
              <h1 className="mt-4 text-[24px] font-bold leading-tight" style={{ color: INK }} data-testid="qr-track-title">
                {t.statusTitle[order.status]}
              </h1>
            </section>

            <dl className="mt-6 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <dt className="text-[14px] text-zinc-500">{t.orderNo}</dt>
                <dd className="text-[22px] font-bold tabular-nums" style={{ color: INK }} data-testid="qr-order-no">
                  #{order.orderNo ?? '—'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 px-4 py-3.5">
                <dt className="flex items-center gap-1.5 text-[14px] text-zinc-500">
                  <MapPin className="h-4 w-4" aria-hidden />
                  {t.delivery}
                </dt>
                <dd className="text-right text-[15px] font-semibold" style={{ color: INK }}>{order.locationName}</dd>
              </div>
            </dl>

            <p className="mt-4 text-center text-[15px] leading-relaxed text-zinc-600">
              {t.statusBody[order.status]}
              {order.status === 'cancelled' && (
                <span className="mt-1 block text-[14px]">{order.refundStatus === 'refunded' ? t.refunded : t.cancelledRefund}</span>
              )}
            </p>

            {order.status !== 'cancelled' && (
              <ol className="mt-6 grid grid-cols-4 gap-1" aria-label={t.statusTitle[order.status]}>
                {steps.map((s, i) => (
                  <li key={s.key} className="flex flex-col items-center text-center">
                    <span className="flex w-full items-center">
                      <span className={`h-[3px] flex-1 rounded ${i === 0 ? 'opacity-0' : s.done ? '' : 'bg-zinc-200'}`} style={s.done && i > 0 ? { background: PRIMARY } : undefined} />
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${s.done ? 'text-white' : 'bg-zinc-100 text-zinc-400'} ${i === currentIdx && !terminal ? 'ring-4 ring-[#2168b8]/20' : ''}`}
                        style={s.done ? { background: PRIMARY } : undefined}
                      >
                        {s.done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : i + 1}
                      </span>
                      <span className={`h-[3px] flex-1 rounded ${i === steps.length - 1 ? 'opacity-0' : steps[i + 1].done ? '' : 'bg-zinc-200'}`} style={i < steps.length - 1 && steps[i + 1].done ? { background: PRIMARY } : undefined} />
                    </span>
                    <span className={`mt-1.5 text-[12px] leading-tight ${s.done ? 'font-semibold text-zinc-800' : 'text-zinc-400'}`}>{s.label}</span>
                    <span className="text-[11px] tabular-nums text-zinc-400">{timeOf(s.at, t.numberLocale)}</span>
                  </li>
                ))}
              </ol>
            )}

            {!terminal && (
              <p className="mt-5 flex items-center justify-center gap-2 text-[12.5px] text-zinc-500">
                <span className={`h-2 w-2 rounded-full ${offline ? 'bg-amber-500' : 'animate-pulse bg-emerald-500'}`} aria-hidden />
                {offline ? t.reconnecting : t.liveUpdates}
              </p>
            )}

            <section className="mt-8">
              <h2 className="text-[15px] font-semibold" style={{ color: INK }}>{t.items}</h2>
              <ul className="mt-2 divide-y divide-zinc-100">
                {order.items.map((l, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 py-2.5 text-[15px]">
                    <div className="min-w-0">
                      <p>
                        <span className="font-semibold tabular-nums">{l.qty} ×</span> {l.title}
                      </p>
                      {l.note && <p className="text-[13px] italic text-zinc-500">{l.note}</p>}
                    </div>
                    <span className="shrink-0 tabular-nums">{price(l.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              {order.note && (
                <p className="mt-2 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-[13px] text-zinc-600">
                  <span className="font-medium text-zinc-800">{t.note}:</span> {order.note}
                </p>
              )}
              <p className="mt-3 flex items-baseline justify-between border-t border-zinc-200 pt-3">
                <span className="text-[15px] font-medium text-zinc-600">{t.total}</span>
                <span className="text-[20px] font-bold tabular-nums" style={{ color: INK }}>{price(order.total)}</span>
              </p>
            </section>
          </>
        )}

        {!(order.paymentStatus === 'failed') && (
          <div className="mt-8 space-y-3">
            <Link href={menuHref} className="flex h-13 min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white" style={{ background: PRIMARY }}>
              <Plus className="h-5 w-5" aria-hidden />
              {t.newOrder}
            </Link>
            <button type="button" onClick={copyLink} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-zinc-200 text-[15px] font-medium text-zinc-700">
              {copied ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? t.linkCopied : t.copyLink}
            </button>
            <p className="text-center text-[12.5px] leading-relaxed text-zinc-500">{t.trackHint}</p>
          </div>
        )}
      </main>
    </div>
  )
}
