'use client'

import { useCallback, useState } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { ChevronRight, Ruler, Toilet, Users } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import type { TourBoat } from '@/lib/sanity/getTourBoat'
import styles from './TourBoatCards.module.css'

const BoatDetailModal = dynamic(() => import('./BoatDetailModal'), { ssr: false })

const TEXT: Record<
  SiteLocale,
  { heading: string; guests: (n: number) => string; meters: (n: number) => string; wc: (n: number) => string; details: string }
> = {
  tr: { heading: 'Tekneniz', guests: (n) => `${n} misafir`, meters: (n) => `${n} metre`, wc: (n) => `${n} tuvalet`, details: 'Detayları gör' },
  en: { heading: 'Your boat', guests: (n) => `${n} guests`, meters: (n) => `${n} metres`, wc: (n) => `${n} toilets`, details: 'See details' },
  de: { heading: 'Ihr Boot', guests: (n) => `${n} Gäste`, meters: (n) => `${n} Meter`, wc: (n) => `${n} Toiletten`, details: 'Details ansehen' },
  ru: { heading: 'Ваш корабль', guests: (n) => `Гостей: ${n}`, meters: (n) => `${n} м`, wc: (n) => `Туалеты: ${n}`, details: 'Подробнее' },
}

/** Tur sayfası: tekne satırı; tıklanınca ayrıntı penceresi açılır. */
export default function TourBoatCards({ boat, locale }: { boat: TourBoat; locale: SiteLocale }) {
  const text = TEXT[locale]
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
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
              {boat.capacity != null && (
                <span className={styles.spec}>
                  <Users aria-hidden /> {text.guests(boat.capacity)}
                </span>
              )}
              {boat.lengthMeters != null && (
                <span className={styles.spec}>
                  <Ruler aria-hidden /> {text.meters(boat.lengthMeters)}
                </span>
              )}
              {boat.wc != null && (
                <span className={styles.spec}>
                  <Toilet aria-hidden /> {text.wc(boat.wc)}
                </span>
              )}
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
