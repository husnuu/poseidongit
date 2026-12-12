'use client'

import { Check, ChevronRight, UtensilsCrossed, Waves } from 'lucide-react'
import { fromMin, type TourState } from '@/lib/onboard/tourState'
import type { EffectiveProgram, L10n } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { TourStatusCard } from './TourStatus'
import { INK, MUTED, NAVY, PRIMARY } from './ui'

type Props = {
  program: EffectiveProgram
  tour: TourState
  nowMs: number
  locale: 'tr' | 'en'
  t: OnboardText
  loc: (v: L10n) => string
  tourTitle: string
  boardingTime: string | null
  meetingPoint: string | null
  notices: React.ReactNode
  onOpenCove: (slug: string) => void
}

export function ProgramView({ program, tour, nowMs, locale, t, loc, tourTitle, boardingTime, meetingPoint, notices, onOpenCove }: Props) {
  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-4">
      <p className="mb-3 text-[15px] font-medium" style={{ color: MUTED }}>{tourTitle}</p>
      {notices}
      <TourStatusCard program={program} tour={tour} nowMs={nowMs} locale={locale} t={t} loc={loc} boardingTime={boardingTime} meetingPoint={meetingPoint} compact />

      <ol className="relative mt-7">
        {program.stops.map((s, i) => {
          const timing = tour.timings[i]
          const isCurrent = tour.mode === 'atStop' && tour.index === i
          const isNext = tour.nextIndex === i && tour.mode !== 'after'
          const done = tour.doneIndexes.includes(i) && !isCurrent
          const last = i === program.stops.length - 1
          const lunchHere = s.lunch && program.lunch
          return (
            <li key={s.id} className="relative flex gap-4 pb-7 last:pb-0" aria-current={isCurrent ? 'step' : undefined}>
              {!last && (
                <span
                  className="absolute left-[19px] top-10 bottom-0 w-[2px] rounded-full"
                  style={{ background: done || isCurrent ? NAVY : '#dbe3ec' }}
                  aria-hidden
                />
              )}
              <span
                className={`relative z-[1] flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                  isCurrent ? 'text-white ring-4 ring-[#2168b8]/20' : done ? 'text-white' : 'bg-white ring-2 ring-[#cfd9e5]'
                }`}
                style={isCurrent ? { background: PRIMARY } : done ? { background: NAVY } : { color: NAVY }}
              >
                {done ? <Check className="h-5 w-5" strokeWidth={2.6} aria-hidden /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="text-[16px] font-bold tabular-nums" style={{ color: isCurrent ? PRIMARY : INK }}>{s.time}</span>
                  <h3 className="text-[17px] font-semibold leading-snug" style={{ color: INK }}>{loc(s.title)}</h3>
                  {isCurrent && <Badge tone="primary">{t.current}</Badge>}
                  {isNext && !isCurrent && <Badge tone="soft">{t.upcoming}</Badge>}
                  {done && <span className="sr-only">{t.done}</span>}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {s.swim && (
                    <Chip>
                      <Waves className="h-3.5 w-3.5" aria-hidden /> {t.swim}
                    </Chip>
                  )}
                  {lunchHere && program.lunch && (
                    <Chip>
                      <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden /> {t.lunchTag} {program.lunch.start}–{program.lunch.end}
                    </Chip>
                  )}
                  {s.kind === 'stop' && timing && timing.depart > timing.arrive && (
                    <Chip muted>{t.estDepart(fromMin(timing.depart))}</Chip>
                  )}
                </div>
                {loc(s.description) && <p className="mt-2 text-[15px] leading-relaxed" style={{ color: MUTED }}>{loc(s.description)}</p>}
                {s.imageUrl && (isCurrent || isNext) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.imageUrl} alt="" loading="lazy" className="mt-3 aspect-[16/9] w-full rounded-2xl object-cover" />
                )}
                {s.coveSlug && (
                  <button
                    type="button"
                    onClick={() => onOpenCove(s.coveSlug!)}
                    className="mt-2.5 inline-flex items-center gap-1 text-[14px] font-semibold"
                    style={{ color: PRIMARY }}
                  >
                    {t.openCove}
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <p className="mt-8 rounded-2xl bg-[#f4f7fa] px-4 py-3 text-[13.5px] leading-relaxed" style={{ color: MUTED }}>{t.planNote}</p>
    </div>
  )
}

function Badge({ children, tone }: { children: React.ReactNode; tone: 'primary' | 'soft' }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${tone === 'primary' ? 'text-white' : 'bg-[#e8f0fa] text-[#123a66]'}`}
      style={tone === 'primary' ? { background: PRIMARY } : undefined}
    >
      {children}
    </span>
  )
}

function Chip({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-medium ${muted ? 'bg-zinc-100 text-zinc-700' : 'bg-[#eef6ff] text-[#123a66]'}`}>
      {children}
    </span>
  )
}
