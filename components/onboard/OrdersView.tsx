'use client'

import { ChevronRight, QrCode, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { loadCart, loadOrderRefs, saveCart, type StoredOrderRef } from '@/components/qrMenu/storage'
import { QR_LIMITS } from '@/lib/qrMenu/config'
import { formatQrPrice } from '@/lib/qrMenu/customerText'
import type { QrCustomerOrder } from '@/lib/qrMenu/types'
import { onboardOrderPath } from '@/lib/onboard/paths'
import type { OnboardText } from '@/lib/onboard/text'
import { INK, MUTED, NAVY, OK, PRIMARY } from './ui'

type Row = { ref: StoredOrderRef; order: QrCustomerOrder | null }

type Props = {
  code: string | null
  locale: 'tr' | 'en'
  t: OnboardText
  orderingOpen: boolean
  availableIds: Set<string>
  onReorder: () => void
  onActiveCount?: (n: number) => void
}

export function OrdersView({ code, locale, t, orderingOpen, availableIds, onReorder, onActiveCount }: Props) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [offline, setOffline] = useState(false)

  const load = useCallback(async () => {
    const refs = loadOrderRefs(code ?? undefined).slice(0, 10)
    let failed = false
    const out = await Promise.all(
      refs.map(async (ref): Promise<Row> => {
        try {
          const res = await fetch(`/api/qr-menu/orders/${ref.id}?k=${encodeURIComponent(ref.token)}`, { cache: 'no-store' })
          if (!res.ok) return { ref, order: null }
          const { order } = (await res.json()) as { order: QrCustomerOrder }
          return { ref, order }
        } catch {
          failed = true
          return { ref, order: null }
        }
      }),
    )
    setOffline(failed)
    // Ödemesi başarısız / hiç tamamlanmamış siparişler listede kalabalık yapmasın.
    setRows(out.filter((r) => !r.order || (r.order.paymentStatus !== 'failed' && r.order.paymentStatus !== 'pending')))
  }, [code])

  useEffect(() => {
    let stop = false
    let timer = 0
    const tick = async () => {
      if (document.visibilityState === 'visible') await load()
      if (!stop) timer = window.setTimeout(tick, 10_000)
    }
    void tick()
    return () => {
      stop = true
      window.clearTimeout(timer)
    }
  }, [load])

  useEffect(() => {
    onActiveCount?.((rows ?? []).filter((r) => r.order && r.order.paymentStatus === 'paid' && ['new', 'preparing', 'ready'].includes(r.order.status)).length)
  }, [rows, onActiveCount])

  const price = (n: number) => formatQrPrice(n, t.numberLocale)
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale === 'en' ? 'en-GB' : 'tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })

  const reorder = (o: QrCustomerOrder) => {
    if (!code) return
    const cart = loadCart(code)
    for (const it of o.items) {
      if (!it.itemId || !availableIds.has(it.itemId)) continue
      const prev = cart.lines[it.itemId]?.qty ?? 0
      cart.lines[it.itemId] = { qty: Math.min(QR_LIMITS.maxQtyPerLine, prev + it.qty), note: it.note ?? cart.lines[it.itemId]?.note ?? '' }
    }
    saveCart(code, cart)
    onReorder()
  }

  const status = (o: QrCustomerOrder) => {
    if (o.paymentStatus === 'unverified') return { text: t.orderPending, color: MUTED }
    if (o.status === 'cancelled') return { text: t.orderStatus.cancelled, color: MUTED }
    if (o.status === 'delivered') return { text: t.orderStatus.delivered, color: OK }
    if (o.status === 'ready') return { text: t.orderStatus.ready, color: PRIMARY }
    if (o.status === 'preparing') return { text: t.orderStatus.preparing, color: PRIMARY }
    return { text: t.orderStatus.paid, color: PRIMARY }
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-4" aria-live="polite">
      {!code && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl bg-[#f2f7fc] px-4 py-3.5">
          <QrCode className="mt-0.5 h-5 w-5 shrink-0" style={{ color: NAVY }} aria-hidden />
          <p className="text-[15px] leading-snug" style={{ color: INK }}>{t.ordersNeedLocation}</p>
        </div>
      )}
      {rows && rows.length === 0 && <p className="py-10 text-center text-[15px]" style={{ color: MUTED }}>{t.ordersEmpty}</p>}
      {offline && <p className="mb-3 text-[13.5px]" style={{ color: MUTED }}>{t.orderStatusOffline}</p>}
      <ul className="space-y-3">
        {(rows ?? []).map(({ ref, order }) => {
          const st = order ? status(order) : null
          const canReorder = !!order && !!code && order.locationCode === code && orderingOpen && order.items.some((i) => availableIds.has(i.itemId))
          return (
            <li key={ref.id} className="rounded-[20px] border border-zinc-200 bg-white p-4" data-testid="onboard-order">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[17px] font-semibold" style={{ color: INK }}>
                    {order?.orderNo || ref.orderNo ? t.orderNo(String(order?.orderNo ?? ref.orderNo)) : t.orderPending}
                  </p>
                  {st ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-[14px] font-medium" style={{ color: st.color }}>
                      <span className="h-2 w-2 rounded-full" style={{ background: st.color }} aria-hidden />
                      {st.text}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[14px]" style={{ color: MUTED }}>{t.orderStatusOffline}</p>
                  )}
                </div>
                {order && (
                  <div className="shrink-0 text-right">
                    <p className="text-[16px] font-bold tabular-nums" style={{ color: INK }}>{price(order.total)}</p>
                    <p className="text-[13px] tabular-nums" style={{ color: MUTED }}>{time(order.createdAt)}</p>
                  </div>
                )}
              </div>
              {order && (
                <p className="mt-2 text-[14px] leading-snug" style={{ color: MUTED }}>
                  {order.items.map((i) => `${i.qty} × ${i.title}`).join(', ')}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={onboardOrderPath(ref.code, ref.id, ref.token, locale)}
                  className="inline-flex h-10 items-center gap-1 rounded-full px-4 text-[14px] font-semibold text-white"
                  style={{ background: NAVY }}
                >
                  {t.track}
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </a>
                {canReorder && (
                  <button
                    type="button"
                    onClick={() => reorder(order!)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ring-1 ring-zinc-300"
                    style={{ color: INK }}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    {t.reorder}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
