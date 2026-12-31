'use client'

import { useCallback, useState } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { Calendar, ChevronRight, Ruler, Users } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import type { TourBoat } from '@/lib/sanity/getTourBoat'
import styles from './TourBoatCards.module.css'

const BoatDetailModal = dynamic(() => import('./BoatDetailModal'), { ssr: false })

const TEXT: Record<
  SiteLocale,
  { heading: string; length: string; meters: (n: number) => string; year: string; crew: string; details: string }
> = {
  tr: { heading: 'Tekneniz', length: 'Boy', meters: (n) => `${n} metre`, year: 'Yapım yılı', crew: 'Mürettebat', details: 'Detayları gör' },
  en: { heading: 'Your boat', length: 'Length', meters: (n) => `${n} metres`, year: 'Built', crew: 'Crew', details: 'See details' },
  de: { heading: 'Ihr Boot', length: 'Länge', meters: (n) => `${n} Meter`, year: 'Baujahr', crew: 'Besatzung', details: 'Details ansehen' },
  ru: { heading: 'Ваш корабль', length: 'Длина', meters: (n) => `${n} м`, year: 'Год постройки', crew: 'Экипаж', details: 'Подробнее' },
}

/** Tur sayfası: tekne satırı; tıklanınca ayrıntı penceresi açılır. */
export default function TourBoatCards({ boat, locale }: { boat: TourBoat; locale: SiteLocale }) {
  const text = TEXT[locale]
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const specs = [
    { Icon: Ruler, label: text.length, value: boat.lengthMeters != null ? text.meters(boat.lengthMeters) : null },
    { Icon: Calendar, label: text.year, value: boat.buildYear },
    { Icon: Users, label: text.crew, value: boat.crew },
  ].filter((spec) => spec.value != null)
  return (
    <section aria-labelledby="tour-boat-heading">
      <h2 id="tour-boat-heading" className="sr-only">
        {text.heading}
      </h2>
      <div className={styles.cards}>
        <button type="button" className={styles.card} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className={styles.thumb}>
            {boat.photos[0] && <Image src={boat.photos[0]} alt="" fill sizes="200px" className={styles.photo} />}
          </span>
          <span className={styles.body}>
            <span className={styles.eyebrow} aria-hidden>
              {text.heading}
            </span>
            <span className={styles.title}>{boat.name}</span>
            <span className={styles.specs}>
              {specs.map(({ Icon, label, value }) => (
                <span key={label} className={styles.spec}>
                  <Icon aria-hidden />
                  <span>
                    {label}: <strong>{value}</strong>
                  </span>
                </span>
              ))}
            </span>
          </span>
          <span className={styles.cta}>{text.details}</span>
          <span className={styles.arrow} aria-hidden>
            <ChevronRight />
          </span>
        </button>
      </div>
      {open && <BoatDetailModal boat={boat} locale={locale} onClose={close} />}
    </section>
  )
}
