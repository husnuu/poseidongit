'use client'

import { Anchor, ArrowRight, Clock, MapPin, Sailboat, UtensilsCrossed } from 'lucide-react'
import { formatCountdown, formatDuration, fromMin, toMin, type TourState } from '@/lib/onboard/tourState'
import type { EffectiveProgram, L10n } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { INK, LINE, MUTED, PRIMARY } from './ui'

type Props = {
  program: EffectiveProgram
  tour: TourState
  nowMs: number
  locale: 'tr' | 'en'
  t: OnboardText
  loc: (v: L10n) => string
  boardingTime: string | null
  meetingPoint: string | null
}

const LABEL = 'text-[12.5px] font-extrabold uppercase tracking-[0.08em]'

/** Turun şu anki durumu: geri sayım, bulunulan / sıradaki durak, tahmini varış, ilerleme.
    Kart değil: üst bileşenin bölümü içinde düz akar. */
export function TourNow({ program, tour, nowMs, locale, t, loc, boardingTime, meetingPoint }: Props) {
  const stops = program.stops
  const next = tour.nextIndex != null ? stops[tour.nextIndex] : null
  const here = tour.index >= 0 ? stops[tour.index] : null
  const dur = (m: number) => formatDuration(m, locale)
  const startMin = tour.timings[0]?.depart
  const endMin = tour.timings[tour.timings.length - 1]?.arrive

  if (tour.mode === 'cancelled') {
    return <p className="text-[16px] leading-relaxed" style={{ color: INK }}>{program.routeNote ? loc(program.routeNote) : t.routeCancelled}</p>
  }

  if (tour.mode === 'after') {
    return (
      <div>
        <p className="text-[20px] font-extrabold leading-snug" style={{ color: INK }}>{t.thanksTitle}</p>
        <p className="mt-1 text-[15px]" style={{ color: MUTED }}>{t.thanksBody}</p>
      </div>
    )
  }

  if (tour.mode === 'before') {
    // Geri sayım: İstanbul saatiyle bugünkü kalkışa.
    const msLeft = (tour.minutesToNext ?? 0) * 60_000
    return (
      <div>
        <p className={LABEL} style={{ color: MUTED }}>{t.departureIn}</p>
        <p className="mt-1 text-[42px] font-extrabold leading-none tracking-tight tabular-nums" style={{ color: INK }} suppressHydrationWarning>
          {formatCountdown(msLeft)}
        </p>
        <ul className="mt-4 space-y-2 text-[15px]" style={{ color: INK }}>
          {startMin != null && (
            <Line icon={<Sailboat className="h-[18px] w-[18px]" aria-hidden />}>{t.departsAt(fromMin(startMin))}</Line>
          )}
          {boardingTime && <Line icon={<Clock className="h-[18px] w-[18px]" aria-hidden />}>{t.boardingFrom(boardingTime)}</Line>}
          {meetingPoint && <Line icon={<MapPin className="h-[18px] w-[18px]" aria-hidden />}>{meetingPoint}</Line>}
        </ul>
        {stops.length >= 2 && <ProgressTrack program={program} tour={tour} nowMs={nowMs} t={t} loc={loc} />}
      </div>
    )
  }

  const atStop = tour.mode === 'atStop' && here
  return (
    <div>
      <p className={`flex items-center gap-2 ${LABEL}`} style={{ color: PRIMARY }}>
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none" style={{ background: PRIMARY }} />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: PRIMARY }} />
        </span>
        {atStop ? t.nowAt : t.cruisingTo}
        <span style={{ color: MUTED }}>· {t.stage[tour.phase]}</span>
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-[26px] font-extrabold leading-tight" style={{ color: INK }}>
        {!atStop && next && <ArrowRight className="h-6 w-6 shrink-0" style={{ color: PRIMARY }} strokeWidth={2.6} aria-label={t.nextStop} />}
        <span className="min-w-0">{atStop ? loc(here.title) : next ? loc(next.title) : ''}</span>
      </p>
      {atStop && tour.minutesToLeave != null && tour.minutesToLeave > 0 && (
        <p className="mt-0.5 text-[15px]" style={{ color: MUTED }}>{t.leavesIn(dur(tour.minutesToLeave))}</p>
      )}
      {!atStop && next && tour.minutesToNext != null && (
        <p className="mt-0.5 text-[15px]" style={{ color: MUTED }}>
          {t.eta} {next.time} · {t.etaIn(dur(tour.minutesToNext))}
        </p>
      )}

      {atStop && next && (
        <div className="mt-4 flex items-end justify-between gap-4 border-t pt-3.5" style={{ borderColor: LINE }}>
          <div className="min-w-0">
            <p className={LABEL} style={{ color: MUTED }}>{next.kind === 'arrival' ? t.returnEta : t.nextStop}</p>
            <p className="mt-0.5 truncate text-[17px] font-bold" style={{ color: INK }}>{loc(next.title)}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[22px] font-extrabold leading-none tabular-nums" style={{ color: INK }}>{next.time}</p>
            {tour.minutesToNext != null && <p className="mt-1 text-[13px]" style={{ color: MUTED }}>{t.etaIn(dur(tour.minutesToNext))}</p>}
          </div>
        </div>
      )}

      {(tour.lunchNow || (tour.lunchStartsIn != null && tour.lunchStartsIn <= 60)) && (
        <p className="mt-3.5 flex items-center gap-2 text-[15px] font-semibold text-[#9a5b00]">
          <UtensilsCrossed className="h-[18px] w-[18px] shrink-0" aria-hidden />
          {tour.lunchNow ? t.lunchNow : t.lunchIn(dur(tour.lunchStartsIn ?? 0))}
        </p>
      )}
      {tour.phase === 'returning' && endMin != null && next?.kind !== 'arrival' && (
        <p className="mt-3 flex items-center gap-2 text-[15px]" style={{ color: INK }}>
          <Anchor className="h-[18px] w-[18px] shrink-0" style={{ color: PRIMARY }} aria-hidden />
          {t.returnEta}: <span className="font-bold tabular-nums">{fromMin(endMin)}</span>
        </p>
      )}
      {stops.length >= 2 && <ProgressTrack program={program} tour={tour} nowMs={nowMs} t={t} loc={loc} />}
    </div>
  )
}

function Line({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="shrink-0" style={{ color: PRIMARY }}>{icon}</span>
      {children}
    </li>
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
        className="relative h-1.5 rounded-full bg-[#e4e8ee]"
        role="progressbar"
        aria-label={t.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-out" style={{ width: `${pct}%`, background: PRIMARY }} />
        {program.stops.map((s, i) => {
          const at = ((toMin(s.time) - start) / span) * 100
          const done = tour.doneIndexes.includes(i) || (tour.mode === 'atStop' && i === tour.index)
          return (
            <span
              key={s.id}
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
              style={{ left: `${Math.min(100, Math.max(0, at))}%`, background: done ? PRIMARY : '#c5cfdb' }}
              title={`${s.time} · ${loc(s.title)}`}
              aria-hidden
            />
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[12.5px] font-semibold tabular-nums" style={{ color: MUTED }}>
        <span>{program.stops[0]?.time}</span>
        <span>{program.stops[program.stops.length - 1]?.time}</span>
      </div>
    </div>
  )
}
