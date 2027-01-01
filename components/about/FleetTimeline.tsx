import Image from 'next/image'
import HomeCardStrip from '@/components/home/HomeCardStrip'
import type { SiteLocale } from '@/lib/i18n/config'

export type FleetTimelineBoat = {
  year?: string | null
  name?: string | null
  description?: string | null
  imageUrl: string | null
  imageAlt?: string | null
}

const ARROW_LABELS: Record<SiteLocale, { prev: string; next: string }> = {
  tr: { prev: 'Önceki tekneler', next: 'Sonraki tekneler' },
  en: { prev: 'Previous boats', next: 'Next boats' },
  de: { prev: 'Vorherige Boote', next: 'Nächste Boote' },
  ru: { prev: 'Предыдущие суда', next: 'Следующие суда' },
}

/** Filo zaman çizgisi: yana kayan şerit; üstte yıllar ve çizgi, altında teknenin fotoğrafı ve hikayesi. */
export default function FleetTimeline({
  boats,
  noImageLabel,
  label,
  locale,
}: {
  boats: FleetTimelineBoat[]
  noImageLabel: string
  label: string
  locale: SiteLocale
}) {
  if (boats.length === 0) return null

  return (
    <div className="[--strip-gutter:1rem]">
    <HomeCardStrip label={label} prevLabel={ARROW_LABELS[locale].prev} nextLabel={ARROW_LABELS[locale].next}>
      {boats.map((boat, i) => {
        const isLast = i === boats.length - 1
        return (
          <article key={`${boat.year}-${boat.name}-${i}`}>
            <p className="m-0 text-[22px] font-extrabold leading-none tabular-nums text-[var(--primary,#2168b8)]">{boat.year}</p>
            <div className="relative my-4 h-3" aria-hidden>
              {/* Çizgi kartlar arasındaki boşluğu da geçer; son teknede biter. */}
              <span
                className={`absolute left-0 top-[5px] h-[2px] bg-[#cfdbe6] ${isLast ? 'w-3' : 'w-[calc(100%+16px)] sm:w-[calc(100%+32px)]'}`}
              />
              <span
                className={`absolute left-0 top-0 h-3 w-3 rounded-full border-2 border-[var(--primary,#2168b8)] ${
                  isLast ? 'bg-[var(--primary,#2168b8)]' : 'bg-white'
                }`}
              />
            </div>
            <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-[#e8edf3]">
              {boat.imageUrl ? (
                <Image
                  src={boat.imageUrl}
                  alt={boat.imageAlt || boat.name || ''}
                  fill
                  sizes="(max-width: 640px) 86vw, 332px"
                  className="object-cover"
                />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">{noImageLabel}</span>
              )}
            </div>
            {boat.name ? (
              <h3 className="mb-0 mt-4 text-[18px] font-extrabold leading-snug text-[var(--secondary,#131719)]">{boat.name.trim()}</h3>
            ) : null}
            {boat.description ? (
              <p className="mb-0 mt-2 text-[15px] leading-relaxed text-[var(--text-color,#58595b)]">{boat.description}</p>
            ) : null}
          </article>
        )
      })}
    </HomeCardStrip>
    </div>
  )
}
