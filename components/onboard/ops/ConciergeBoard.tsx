'use client'

import { Loader2, MapPin } from 'lucide-react'
import { formatTime } from '@/components/staff/staffUi'
import { minutesSince } from '@/components/qrMenu/ops/useLiveOrders'
import { waitTone } from '@/components/qrMenu/ops/OrderTicket'
import { CONCIERGE_STAFF_LABELS, CONCIERGE_STATUS_LABELS } from '@/lib/onboard/config'
import type { ConciergeRequest } from '@/lib/onboard/types'

export type ConciergeAction = 'accept' | 'start' | 'done' | 'cancel'
export type ConciergePayload = { requests: ConciergeRequest[]; recentClosed: ConciergeRequest[]; serverTime: string }

const EDGE = { ok: 'border-l-[#d4d8dd]', warn: 'border-l-amber-400', late: 'border-l-rose-500' }
const WAIT_TEXT = { ok: 'text-[#646b75]', warn: 'text-amber-700', late: 'text-rose-600' }
const STATUS_DOT: Record<ConciergeRequest['status'], string> = {
  new: 'bg-rose-500',
  accepted: 'bg-amber-500',
  in_progress: 'bg-primary',
  done: 'bg-emerald-600',
  cancelled: 'bg-[#9aa1a9]',
}

/** Servis ekranı: konuma bağlı concierge talepleri (en eski üstte). */
export function ConciergeBoard({
  data,
  now,
  flash,
  busyKey,
  onAction,
}: {
  data: ConciergePayload
  now: number
  flash: Set<string>
  busyKey: string | null
  onAction: (r: ConciergeRequest, a: ConciergeAction) => void
}) {
  const open = data.requests
  return (
    <>
      <h2 className="mt-5 text-[15px] font-semibold">
        Açık talepler <span className="tabular-nums text-[#646b75]">{open.length}</span>
      </h2>
      {open.length === 0 ? (
        <p className="mt-3 border-y border-[#e9ebee] py-10 text-center text-[15px] text-[#646b75]">Bekleyen talep yok.</p>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {open.map((r) => {
            const min = minutesSince(r.createdAt, now)
            const tone = waitTone(min)
            const busy = (a: ConciergeAction) => busyKey === `${r.id}:${a}`
            const sub = [r.location.deck].filter(Boolean).join(' · ')
            return (
              <article
                key={r.id}
                className={`rounded-lg border border-[#e3e6ea] border-l-4 bg-white ${EDGE[tone]} ${flash.has(r.id) ? 'ring-2 ring-primary/40' : ''}`}
                data-testid="concierge-ticket"
              >
                <div className="px-4 pt-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-[14px] text-[#3b4149]">
                      <span className={`h-2 w-2 rounded-full ${STATUS_DOT[r.status]}`} aria-hidden />
                      {CONCIERGE_STATUS_LABELS[r.status]}
                      <span className="text-[#8a919a]">· {formatTime(r.createdAt)}</span>
                    </span>
                    <span className={`inline-flex items-center gap-1 text-[15px] font-semibold tabular-nums ${WAIT_TEXT[tone]}`}>
                      {tone === 'late' && <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" aria-hidden />}
                      {min} dk
                    </span>
                  </div>
                  <p className="mt-1 text-[22px] font-bold leading-tight text-[#16191d]">{CONCIERGE_STAFF_LABELS[r.service]}</p>
                  <p className="mt-1 flex items-start gap-1.5 text-[17px] font-semibold leading-snug text-[#16191d]">
                    <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
                    {r.location.name}
                  </p>
                  {sub && <p className="ml-6 text-[13px] text-[#646b75]">{sub}</p>}
                  {r.note && <p className="mt-2 rounded-md bg-[#fff8e6] px-3 py-2 text-[15px] text-[#5c3d00]">{r.note}</p>}
                  {r.acceptedBy && <p className="mt-2 text-[13px] text-[#646b75]">İlgilenen: {r.acceptedBy}</p>}
                </div>
                <div className="mt-3 flex gap-2 border-t border-[#eef0f2] px-4 py-3">
                  {r.status === 'new' && (
                    <button type="button" onClick={() => onAction(r, 'accept')} disabled={!!busyKey} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-[#d4d8dd] bg-white text-[15px] font-medium disabled:opacity-50">
                      {busy('accept') && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      Kabul et
                    </button>
                  )}
                  {r.status === 'accepted' && (
                    <button type="button" onClick={() => onAction(r, 'start')} disabled={!!busyKey} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-[#d4d8dd] bg-white text-[15px] font-medium disabled:opacity-50">
                      {busy('start') && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      Yoldayım
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAction(r, 'done')}
                    disabled={!!busyKey}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-primary text-[15px] font-semibold text-white disabled:opacity-50"
                    data-testid="concierge-done"
                  >
                    {busy('done') && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    Tamamlandı
                  </button>
                </div>
                <div className="-mt-1 px-4 pb-3 text-right">
                  <button type="button" onClick={() => onAction(r, 'cancel')} disabled={!!busyKey} className="text-[13px] text-[#646b75] underline-offset-2 hover:underline disabled:opacity-50">
                    İptal et
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {data.recentClosed.length > 0 && (
        <section className="mt-8 border-t border-[#e9ebee] pt-4">
          <h2 className="text-[14px] font-medium text-[#3b4149]">Son 30 dakikada kapananlar</h2>
          <ul className="mt-2 divide-y divide-[#eef0f2] text-[14px]">
            {data.recentClosed.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <span className="font-semibold">{CONCIERGE_STAFF_LABELS[r.service]}</span> · {r.location.name}
                </span>
                <span className="flex items-center gap-1.5 tabular-nums text-[#646b75]">
                  <span className={`h-2 w-2 rounded-full ${STATUS_DOT[r.status]}`} aria-hidden />
                  {CONCIERGE_STATUS_LABELS[r.status]} · {formatTime(r.doneAt ?? r.cancelledAt)}
                  {r.doneBy || r.cancelledBy ? ` · ${r.doneBy ?? r.cancelledBy}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
