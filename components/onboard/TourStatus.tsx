'use client'

import { Anchor, Clock, MapPin, Sailboat, UtensilsCrossed } from 'lucide-react'
import { formatCountdown, formatDuration, fromMin, toMin, type TourState } from '@/lib/onboard/tourState'
import type { EffectiveProgram, L10n } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { INK, MUTED, NAVY, PRIMARY } from './ui'

type Props = {
  program: EffectiveProgram
  tour: TourState
  nowMs: number
  locale: 'tr' | 'en'
  t: OnboardText
  loc: (v: L10n) => string
  boardingTime: string | null
  meetingPoint: string | null
  compact?: boolean
  onOpenProgram?: () => void
}

/** Ana ekrandaki tur durumu: geri sayım, bulunulan / sıradaki durak, tahmini varış, ilerleme. */
export function TourStatusCard({ program, tour, nowMs, locale, t, loc, boardingTime, meetingPoint, compact, onOpenProgram }: Props) {
  const stops = program.stops
  const next = tour.nextIndex != null ? stops[tour.nextIndex] : null
  const here = tour.index >= 0 ? stops[tour.index] : null
  const dur = (m: number) => formatDuration(m, locale)
  const startMin = tour.timings[0]?.depart
  const endMin = tour.timings[tour.timings.length - 1]?.arrive

  let body: React.ReactNode
  if (tour.mode === 'cancelled') {
    body = <p className="text-[16px] leading-snug" style={{ color: INK }}>{program.routeNote ? loc(program.routeNote) : t.routeCancelled}</p>
  } else if (tour.mode === 'before') {
    // Geri sayım: İstanbul saatiyle bugünkü kalkışa.
    const msLeft = (tour.minutesToNext ?? 0) * 60_000
    body = (
      <>
        <p className="text-[13px] font-medium uppercase tracking-[0.08em]" style={{ color: MUTED }}>{t.departureIn}</p>
        <p className="mt-1 font-mono text-[40px] font-semibold leading-none tracking-tight tabular-nums" style={{ color: NAVY }} suppressHydrationWarning>
          {formatCountdown(msLeft)}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[14.5px]" style={{ color: INK }}>
          {startMin != null && (
            <span className="inline-flex items-center gap-1.5">
              <Sailboat className="h-4 w-4" style={{ color: PRIMARY }} aria-hidden />
              {t.departsAt(fromMin(startMin))}
            </span>
          )}
          {boardingTime && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" style={{ color: PRIMARY }} aria-hidden />
              {t.boardingFrom(boardingTime)}
            </span>
          )}
          {meetingPoint && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" style={{ color: PRIMARY }} aria-hidden />
              {meetingPoint}
            </span>
          )}
        </div>
      </>
    )
  } else if (tour.mode === 'after') {
    body = (
      <>
        <p className="text-[20px] font-semibold leading-snug" style={{ color: NAVY }}>{t.thanksTitle}</p>
        <p className="mt-1 text-[15px]" style={{ color: MUTED }}>{t.thanksBody}</p>
      </>
    )
  } else {
    body = (
      <>
        <div className="flex items-start gap-3">
          <span className="relative mt-1 flex h-3 w-3 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none" style={{ background: PRIMARY }} />
            <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: PRIMARY }} />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-medium uppercase tracking-[0.08em]" style={{ color: MUTED }}>
              {tour.mode === 'atStop' ? t.nowAt : t.cruisingTo}
            </p>
            <p className="text-[21px] font-semibold leading-tight" style={{ color: NAVY }}>
              {tour.mode === 'atStop' && here ? loc(here.title) : next ? `→ ${loc(next.title)}` : ''}
            </p>
            {tour.mode === 'atStop' && tour.minutesToLeave != null && tour.minutesToLeave > 0 && (
              <p className="mt-0.5 text-[14.5px]" style={{ color: MUTED }}>{t.leavesIn(dur(tour.minutesToLeave))}</p>
            )}
          </div>
        </div>
        {next && (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3.5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium" style={{ color: MUTED }}>{next.kind === 'arrival' ? t.returnEta : t.nextStop}</p>
              <p className="truncate text-[16px] font-semibold" style={{ color: INK }}>{loc(next.title)}</p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-[12.5px] font-medium" style={{ color: MUTED }}>{t.eta}</p>
              <p className="text-[16px] font-semibold tabular-nums" style={{ color: INK }}>{next.time}</p>
              {tour.minutesToNext != null && (
                <p className="text-[13px]" style={{ color: MUTED }}>{t.etaIn(dur(tour.minutesToNext))}</p>
              )}
            </div>
          </div>
        )}
        {(tour.lunchNow || (tour.lunchStartsIn != null && tour.lunchStartsIn <= 60)) && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#fff4e0] px-3 py-1.5 text-[13.5px] font-medium text-[#7a4a00]">
            <UtensilsCrossed className="h-4 w-4" aria-hidden />
            {tour.lunchNow ? t.lunchNow : t.lunchIn(dur(tour.lunchStartsIn ?? 0))}
          </p>
        )}
        {tour.phase === 'returning' && endMin != null && next?.kind !== 'arrival' && (
          <p className="mt-3 inline-flex items-center gap-2 text-[14px]" style={{ color: INK }}>
            <Anchor className="h-4 w-4" style={{ color: PRIMARY }} aria-hidden />
            {t.returnEta}: <span className="font-semibold tabular-nums">{fromMin(endMin)}</span>
          </p>
        )}
      </>
    )
  }

  return (
    <div className="rounded-[24px] bg-white p-5 shadow-[0_18px_48px_-18px_rgba(11,37,69,0.35)] ring-1 ring-black/[0.04]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="inline-flex items-center rounded-full bg-[#e8f0fa] px-3 py-1 text-[12.5px] font-semibold text-[#123a66]">{t.stage[tour.phase]}</span>
        {onOpenProgram && !compact && (
          <button type="button" onClick={onOpenProgram} className="text-[13.5px] font-semibold" style={{ color: PRIMARY }}>
            {t.views.program} →
          </button>
        )}
      </div>
      {body}
      {tour.mode !== 'cancelled' && stops.length >= 2 && <ProgressTrack program={program} tour={tour} nowMs={nowMs} t={t} loc={loc} />}
    </div>
  )
}

/** Duraklar zaman çizgisine orantılı yerleştirilir; dolu kısım geçen süre. */
export function ProgressTrack({ program, tour, t, loc }: { program: EffectiveProgram; tour: TourState; nowMs: number; t: OnboardText; loc: (v: L10n) => string }) {
  const start = tour.timings[0]?.depart ?? 0
  const end = tour.timings[tour.timings.length - 1]?.arrive ?? start + 1
  const span = Math.max(1, end - start)
  const pct = Math.round(tour.progress * 1000) / 10
  return (
    <div className="mt-5">
      <div
        className="relative h-2 rounded-full bg-[#e6ecf3]"
        role="progressbar"
        aria-label={t.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-out" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${PRIMARY}, ${NAVY})` }} />
        {program.stops.map((s, i) => {
          const at = ((toMin(s.time) - start) / span) * 100
          const done = tour.doneIndexes.includes(i) || (tour.mode === 'atStop' && i === tour.index)
          return (
            <span
              key={s.id}
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
              style={{ left: `${Math.min(100, Math.max(0, at))}%`, background: done ? NAVY : '#b9c6d6' }}
              title={`${s.time} · ${loc(s.title)}`}
              aria-hidden
            />
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[12.5px] tabular-nums" style={{ color: MUTED }}>
        <span>{program.stops[0]?.time}</span>
        <span>{program.stops[program.stops.length - 1]?.time}</span>
      </div>
    </div>
  )
}
