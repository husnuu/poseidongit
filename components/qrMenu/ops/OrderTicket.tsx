'use client'

import { Check, Loader2, MapPin } from 'lucide-react'
import { QR_LOCATION_KIND_LABELS, QR_STATION_LABELS, QR_WAIT_LATE_MIN, QR_WAIT_WARN_MIN, isQrLocationKind, type QrStation } from '@/lib/qrMenu/config'
import type { QrOrder, QrStationState } from '@/lib/qrMenu/types'
import { formatTime, formatTL } from '@/components/staff/staffUi'
import { minutesSince } from './useLiveOrders'

export type TicketAction =
  | { action: 'start'; station: QrStation }
  | { action: 'item'; itemId: string; ready: boolean }
  | { action: 'stationReady'; station: QrStation }
  | { action: 'deliver' }

const STATE_LABEL: Record<QrStationState, string> = { new: 'Bekliyor', preparing: 'Hazırlanıyor', ready: 'Hazır' }

export function waitTone(min: number): 'ok' | 'warn' | 'late' {
  return min >= QR_WAIT_LATE_MIN ? 'late' : min >= QR_WAIT_WARN_MIN ? 'warn' : 'ok'
}

const EDGE = { ok: 'border-l-[#d4d8dd]', warn: 'border-l-amber-400', late: 'border-l-rose-500' }
const WAIT_TEXT = { ok: 'text-[#646b75]', warn: 'text-amber-700', late: 'text-rose-600' }

function locationSub(order: QrOrder): string {
  const parts = [order.location.deck, order.location.kind && isQrLocationKind(order.location.kind) ? QR_LOCATION_KIND_LABELS[order.location.kind] : null]
  return parts.filter(Boolean).join(' · ')
}

function WaitBadge({ min, label = 'dk' }: { min: number; label?: string }) {
  const tone = waitTone(min)
  return (
    <span className={`inline-flex items-center gap-1 text-[15px] font-semibold tabular-nums ${WAIT_TEXT[tone]}`}>
      {tone === 'late' && <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" aria-hidden />}
      {min} {label}
    </span>
  )
}

function Header({ order, now, right }: { order: QrOrder; now: number; right?: React.ReactNode }) {
  const min = minutesSince(order.paidAt, now)
  const sub = locationSub(order)
  return (
    <div className="px-4 pt-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold tabular-nums text-[#3b4149]">
          #{order.orderNo ?? '—'} <span className="font-normal text-[#8a919a]">· {formatTime(order.paidAt)}</span>
        </span>
        {right ?? <WaitBadge min={min} />}
      </div>
      <p className="mt-1 flex items-start gap-1.5 text-[21px] font-bold leading-tight text-[#16191d]" data-testid="ticket-location">
        <MapPin className="mt-1 h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
        {order.location.name}
      </p>
      {sub && <p className="ml-6 text-[13px] text-[#646b75]">{sub}</p>}
    </div>
  )
}

/** Bar / mutfak fişi: yalnızca o istasyonun ürünleri büyük; diğer istasyon tek satırda. */
export function StationTicket({
  order,
  station,
  now,
  flash,
  busyKey,
  onAction,
  compact = false,
}: {
  order: QrOrder
  station: QrStation
  now: number
  flash?: boolean
  busyKey: string | null
  onAction: (order: QrOrder, a: TicketAction) => void
  compact?: boolean
}) {
  const own = order.items.filter((i) => i.station === station)
  const other: QrStation = station === 'bar' ? 'kitchen' : 'bar'
  const otherItems = order.items.filter((i) => i.station === other)
  const state = order.stations[station] ?? 'new'
  const otherState = order.stations[other]
  const tone = waitTone(minutesSince(order.paidAt, now))
  const busy = (k: string) => busyKey === `${order.id}:${k}`

  return (
    <article
      className={`flex flex-col rounded-lg border border-l-4 border-[#e3e6ea] bg-white transition-shadow ${EDGE[compact ? 'ok' : tone]} ${
        flash ? 'ring-2 ring-primary ring-offset-2' : ''
      }`}
      data-testid="station-ticket"
    >
      <Header order={order} now={now} right={compact ? <span className="text-[13px] font-medium text-emerald-700">Hazır · serviste</span> : undefined} />

      <ul className="mt-3 border-t border-[#eef0f2]">
        {own.map((item) => {
          const ready = Boolean(item.readyAt)
          return (
            <li key={item.id} className="border-b border-[#eef0f2] last:border-b-0">
              <button
                type="button"
                onClick={() => onAction(order, { action: 'item', itemId: item.id, ready: !ready })}
                disabled={busy(`item:${item.id}`)}
                className="flex min-h-[56px] w-full items-start gap-3 px-4 py-3 text-left active:bg-[#f6f7f9]"
                aria-pressed={ready}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 ${
                    ready ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-[#b5bbc2] bg-white'
                  }`}
                >
                  {busy(`item:${item.id}`) ? <Loader2 className="h-4 w-4 animate-spin text-[#646b75]" /> : ready ? <Check className="h-5 w-5" strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[18px] font-semibold leading-snug ${ready ? 'text-[#8a919a] line-through' : 'text-[#16191d]'}`}>
                    <span className="tabular-nums">{item.qty} ×</span> {item.title}
                  </span>
                  {item.note && <span className="mt-0.5 block text-[15px] font-medium text-amber-700">“{item.note}”</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {order.note && (
        <p className="mx-4 mt-3 rounded-md bg-amber-50 px-3 py-2 text-[15px] text-amber-900">
          <span className="font-semibold">Not:</span> {order.note}
        </p>
      )}
      {otherItems.length > 0 && (
        <p className="mx-4 mt-3 text-[13px] text-[#646b75]">
          {QR_STATION_LABELS[other]}: {otherItems.reduce((s, i) => s + i.qty, 0)} ürün · {otherState ? STATE_LABEL[otherState] : ''}
        </p>
      )}

      {!compact && (
        <div className="mt-auto flex gap-2 p-4 pt-3.5">
          {state === 'new' && (
            <button
              type="button"
              onClick={() => onAction(order, { action: 'start', station })}
              disabled={busy('start')}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md border border-[#d4d8dd] bg-white text-[15px] font-semibold text-[#16191d] active:bg-[#f6f7f9] disabled:opacity-60"
            >
              {busy('start') && <Loader2 className="h-4 w-4 animate-spin" />}
              Hazırlamaya başla
            </button>
          )}
          <button
            type="button"
            onClick={() => onAction(order, { action: 'stationReady', station })}
            disabled={busy('stationReady')}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-primary text-[15px] font-semibold text-white active:bg-primary-dark disabled:opacity-60"
          >
            {busy('stationReady') ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={3} />}
            Tümü hazır
          </button>
        </div>
      )}
      {compact && <div className="h-3" />}
    </article>
  )
}

/** Servis fişi: siparişin tamamı (iki istasyon), teslim düğmesi. */
export function ServiceTicket({
  order,
  now,
  flash,
  busyKey,
  onAction,
  canForceDeliver,
}: {
  order: QrOrder
  now: number
  flash?: boolean
  busyKey: string | null
  onAction: (order: QrOrder, a: TicketAction) => void
  canForceDeliver: boolean
}) {
  const ready = order.status === 'ready'
  const tone = waitTone(minutesSince(order.paidAt, now))
  const busy = busyKey === `${order.id}:deliver`
  const readyMin = minutesSince(order.readyAt, now)
  return (
    <article
      className={`flex flex-col rounded-lg border border-l-4 border-[#e3e6ea] bg-white ${ready ? 'border-l-emerald-500' : EDGE[tone]} ${flash ? 'ring-2 ring-emerald-500 ring-offset-2' : ''}`}
      data-testid="service-ticket"
    >
      <Header
        order={order}
        now={now}
        right={
          ready ? (
            <span className="text-[15px] font-semibold text-emerald-700">Hazır · {readyMin} dk</span>
          ) : (
            <WaitBadge min={minutesSince(order.paidAt, now)} />
          )
        }
      />
      <ul className="mt-3 space-y-1.5 border-t border-[#eef0f2] px-4 pt-3">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 text-[16px]">
            <span className={item.readyAt ? 'text-[#16191d]' : 'text-[#646b75]'}>
              <span className="font-semibold tabular-nums">{item.qty} ×</span> {item.title}
              {item.note && <span className="block text-[14px] text-amber-700">“{item.note}”</span>}
            </span>
            <span className={`shrink-0 text-[12px] font-medium ${item.readyAt ? 'text-emerald-700' : 'text-[#8a919a]'}`}>
              {QR_STATION_LABELS[item.station]} {item.readyAt ? '✓' : ''}
            </span>
          </li>
        ))}
      </ul>
      {order.note && (
        <p className="mx-4 mt-3 rounded-md bg-amber-50 px-3 py-2 text-[15px] text-amber-900">
          <span className="font-semibold">Not:</span> {order.note}
        </p>
      )}
      <div className="mx-4 mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#646b75]">
        {(Object.keys(order.stations) as QrStation[]).map((s) => (
          <span key={s}>
            {QR_STATION_LABELS[s]}: <span className={order.stations[s] === 'ready' ? 'font-medium text-emerald-700' : ''}>{STATE_LABEL[order.stations[s]!]}</span>
          </span>
        ))}
        <span className="ml-auto tabular-nums">{formatTL(order.total)}</span>
      </div>
      {(ready || canForceDeliver) && (
        <div className="mt-auto p-4 pt-3.5">
          <button
            type="button"
            onClick={() => onAction(order, { action: 'deliver' })}
            disabled={busy}
            className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-md text-[15px] font-semibold disabled:opacity-60 ${
              ready ? 'bg-emerald-600 text-white active:bg-emerald-700' : 'border border-[#d4d8dd] bg-white text-[#16191d]'
            }`}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={3} />}
            Teslim edildi
          </button>
        </div>
      )}
      {!(ready || canForceDeliver) && <div className="h-4" />}
    </article>
  )
}
