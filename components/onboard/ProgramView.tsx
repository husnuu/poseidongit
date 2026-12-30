'use client'

import { ArrowRight, Check, UtensilsCrossed, Waves } from 'lucide-react'
import { fromMin, type TourState } from '@/lib/onboard/tourState'
import type { EffectiveProgram, L10n } from '@/lib/onboard/types'
import type { OnboardText } from '@/lib/onboard/text'
import { TourNow } from './TourStatus'
import { HEADING, INK, LINE, MUTED, PRIMARY } from './ui'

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

/** Tur programı: solda saat, ortada rota çizgisi, sağda durak. Şu anki durak mavi şeritle, geçmiş duraklar soluk. */
export function ProgramView({ program, tour, nowMs, locale, t, loc, tourTitle, boardingTime, meetingPoint, notices, onOpenCove }: Props) {
  return (
    <div className="mx-auto max-w-xl pb-8">
      <div className="px-4 pb-6 pt-5">
        <p className={`text-[20px] ${HEADING}`}>{tourTitle}</p>
        {notices && <div className="mt-4">{notices}</div>}
        <div className="mt-5">
          <TourNow program={program} tour={tour} nowMs={nowMs} locale={locale} t={t} loc={loc} boardingTime={boardingTime} meetingPoint={meetingPoint} />
        </div>
      </div>

      <ol className="border-t" style={{ borderColor: LINE }} data-testid="program-list">
        {program.stops.map((s, i) => {
          const timing = tour.timings[i]
          const isCurrent = tour.mode === 'atStop' && tour.index === i
          const isNext = tour.nextIndex === i && tour.mode !== 'after' && !isCurrent
          const done = tour.doneIndexes.includes(i) && !isCurrent
          const first = i === 0
          const last = i === program.stops.length - 1
          const lunchHere = s.lunch && program.lunch
          const tags: React.ReactNode[] = []
          if (s.swim) tags.push(<Tag key="swim" icon={<Waves className="h-4 w-4" aria-hidden />}>{t.swim}</Tag>)
          if (lunchHere && program.lunch)
            tags.push(
              <Tag key="lunch" icon={<UtensilsCrossed className="h-4 w-4" aria-hidden />}>
                {t.lunchTag} {program.lunch.start}–{program.lunch.end}
              </Tag>,
            )
          if (s.kind === 'stop' && timing && timing.depart > timing.arrive) tags.push(<Tag key="dep">{t.estDepart(fromMin(timing.depart))}</Tag>)

          return (
            <li
              key={s.id}
              className={`relative grid grid-cols-[56px_20px_1fr] gap-x-3 px-4 ${isCurrent ? 'bg-[#f2f7fc]' : ''}`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {isCurrent && <span className="absolute inset-y-0 left-0 w-1 bg-[#2168b8]" aria-hidden />}

              {/* Saat */}
              <span
                className={`pt-5 text-right text-[16px] font-extrabold tabular-nums ${done ? 'text-zinc-400' : ''}`}
                style={done ? undefined : { color: isCurrent ? PRIMARY : INK }}
              >
                {s.time}
              </span>

              {/* Rota çizgisi + nokta */}
              <span className="relative flex justify-center" aria-hidden>
                <span className={`absolute w-[2px] ${first ? 'top-[26px]' : 'top-0'} ${last ? 'h-[26px]' : 'bottom-0'}`} style={{ background: done || isCurrent ? PRIMARY : '#d5dde7' }} />
                <span
                  className={`relative mt-[19px] flex h-[16px] w-[16px] items-center justify-center rounded-full ${
                    isCurrent ? 'ring-4 ring-[#2168b8]/20' : ''
                  }`}
                  style={{
                    background: done || isCurrent ? PRIMARY : '#fff',
                    border: done || isCurrent ? 'none' : '2px solid #b7c4d3',
                  }}
                >
                  {done && <Check className="h-2.5 w-2.5 text-white" strokeWidth={4} />}
                </span>
              </span>

              {/* Durak */}
              <div className={`min-w-0 py-4 ${last ? '' : 'border-b'}`} style={{ borderColor: LINE }}>
                {(isCurrent || isNext) && (
                  <p className="mb-0.5 text-[11.5px] font-extrabold uppercase tracking-[0.1em]" style={{ color: isCurrent ? PRIMARY : MUTED }}>
                    {isCurrent ? t.current : t.upcoming}
                  </p>
                )}
                <h3 className={`text-[17px] font-extrabold leading-snug ${done ? 'text-zinc-500' : ''}`} style={done ? undefined : { color: INK }}>
                  {loc(s.title)}
                  {done && <span className="sr-only"> · {t.done}</span>}
                </h3>
                {tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">{tags}</div>}
                {loc(s.description) && !done && <p className="mt-2 text-[14.5px] leading-relaxed" style={{ color: MUTED }}>{loc(s.description)}</p>}
                {s.imageUrl && (isCurrent || isNext) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.imageUrl} alt="" loading="lazy" className="mt-3 aspect-[16/9] w-full rounded-lg object-cover" />
                )}
                {s.coveSlug && (
                  <button
                    type="button"
                    onClick={() => onOpenCove(s.coveSlug!)}
                    className="mt-2.5 inline-flex items-center gap-1 text-[13px] font-extrabold uppercase tracking-wide"
                    style={{ color: PRIMARY }}
                  >
                    {t.openCove}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <p className="mt-6 px-4 text-[12.5px] leading-relaxed" style={{ color: MUTED }}>{t.planNote}</p>
    </div>
  )
}

function Tag({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold" style={{ color: MUTED }}>
      {icon && <span style={{ color: PRIMARY }}>{icon}</span>}
      {children}
    </span>
  )
}
