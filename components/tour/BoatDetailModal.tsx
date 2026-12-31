'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { BedDouble, Calendar, Check, ChevronLeft, ChevronRight, Cog, Gauge, Image as ImageIcon, LifeBuoy, Ruler, Toilet, Users, X, type LucideIcon } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import { displayImageProps } from '@/lib/sanityImage'
import type { TourBoat } from '@/lib/sanity/getTourBoat'
import viewer from '@/components/PhotoGrid.module.css'
import styles from './BoatDetailModal.module.css'

const TEXT: Record<
  SiteLocale,
  { amenities: string; specs: string; year: string; capacity: string; length: string; meters: (n: number) => string; cabins: string; wc: string; crew: string; engines: string; power: string; hp: (n: string) => string; prev: string; next: string }
> = {
  tr: { amenities: 'Teknedeki olanaklar', specs: 'Teknik özellikler', year: 'Yapım yılı', capacity: 'Kapasite', length: 'Uzunluk', meters: (n) => `${n} metre`, cabins: 'Kabin', wc: 'Tuvalet', crew: 'Mürettebat', engines: 'Motor sayısı', power: 'Motor gücü', hp: (n) => `${n} HP`, prev: 'Önceki fotoğraf', next: 'Sonraki fotoğraf' },
  en: { amenities: 'On board', specs: 'Specifications', year: 'Built', capacity: 'Capacity', length: 'Length', meters: (n) => `${n} metres`, cabins: 'Cabins', wc: 'Toilets', crew: 'Crew', engines: 'Engines', power: 'Engine power', hp: (n) => `${n} HP`, prev: 'Previous photo', next: 'Next photo' },
  de: { amenities: 'Ausstattung an Bord', specs: 'Technische Daten', year: 'Baujahr', capacity: 'Kapazität', length: 'Länge', meters: (n) => `${n} Meter`, cabins: 'Kabinen', wc: 'Toiletten', crew: 'Besatzung', engines: 'Motoren', power: 'Motorleistung', hp: (n) => `${n} PS`, prev: 'Vorheriges Foto', next: 'Nächstes Foto' },
  ru: { amenities: 'Удобства на борту', specs: 'Характеристики', year: 'Год постройки', capacity: 'Вместимость', length: 'Длина', meters: (n) => `${n} м`, cabins: 'Каюты', wc: 'Туалеты', crew: 'Экипаж', engines: 'Двигатели', power: 'Мощность', hp: (n) => `${n} л. с.`, prev: 'Предыдущее фото', next: 'Следующее фото' },
}

/** "Tekneniz" kartına basınca açılan pencere: fotoğraf mozaiği, olanaklar ve teknik özellikler. */
export default function BoatDetailModal({ boat, locale, onClose }: { boat: TourBoat; locale: SiteLocale; onClose: () => void }) {
  const text = TEXT[locale]
  const ui = getTourPageUi(locale)
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const [photo, setPhoto] = useState<number | null>(null)
  const { photos, amenities } = boat
  const count = photos.length

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      opener?.focus?.()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (photo != null) setPhoto(null)
        else onClose()
      } else if (photo != null && e.key === 'ArrowRight') setPhoto((photo + 1) % count)
      else if (photo != null && e.key === 'ArrowLeft') setPhoto((photo - 1 + count) % count)
      else if (e.key === 'Tab') {
        // Odak pencerenin içinde kalır.
        const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>(photo != null ? '[data-viewer] button' : 'button') ?? [])]
        if (!items.length) return
        const at = items.indexOf(document.activeElement as HTMLElement)
        if (e.shiftKey ? at <= 0 : at === items.length - 1 || at < 0) {
          e.preventDefault()
          items[e.shiftKey ? items.length - 1 : 0].focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [photo, count, onClose])

  const specs = (
    [
      [Calendar, text.year, boat.buildYear],
      [Users, text.capacity, boat.capacity],
      [Ruler, text.length, boat.lengthMeters != null ? text.meters(boat.lengthMeters) : null],
      [BedDouble, text.cabins, boat.cabins],
      [Toilet, text.wc, boat.wc],
      [LifeBuoy, text.crew, boat.crew],
      [Cog, text.engines, boat.engines],
      [Gauge, text.power, boat.horsepower != null ? text.hp(boat.horsepower.toLocaleString(locale)) : null],
    ] as [LucideIcon, string, string | number | null][]
  ).filter(([, , value]) => value != null)

  return createPortal(
    <div ref={dialogRef} className="siteFontScope">
      <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="boat-modal-title">
        <div className={styles.window} onClick={(e) => e.stopPropagation()}>
          <div className={styles.header}>
            <h2 id="boat-modal-title" lang="en" className={styles.name}>
              {boat.name}
            </h2>
            <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label={ui.photoGridClose}>
              <X aria-hidden />
            </button>
          </div>

          <div className={styles.scroll}>
            {count > 0 && (
              <div className={`${styles.mosaic} ${count < 5 ? styles.single : ''}`}>
                {photos.slice(0, count < 5 ? 1 : 5).map((src, i) => (
                  <button key={src} type="button" className={styles.tile} onClick={() => setPhoto(i)} aria-label={`${boat.name} ${i + 1}`}>
                    <Image src={src} alt="" fill sizes={i === 0 ? '640px' : '384px'} className={styles.photo} {...displayImageProps(src)} />
                  </button>
                ))}
                {count > 1 && (
                  <button type="button" className={styles.all} onClick={() => setPhoto(0)}>
                    <ImageIcon aria-hidden />
                    {count > 5 ? ui.photoGridSeeAllWithExtra(count - 5) : ui.photoGridSeeAll}
                  </button>
                )}
              </div>
            )}

            {amenities.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.heading}>{text.amenities}</h3>
                <ul className={styles.amenities}>
                  {amenities.map((item) => (
                    <li key={item}>
                      <Check aria-hidden /> {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {specs.length > 0 && (
              <section className={styles.section}>
                <h3 className={styles.heading}>{text.specs}</h3>
                <ul className={styles.specs}>
                  {specs.map(([Icon, label, value]) => (
                    <li key={label}>
                      <Icon aria-hidden /> {label}: <strong>{value}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>

      {photo != null && (
        <div data-viewer className={`${viewer.lightboxOverlay} ${styles.viewer}`} onClick={() => setPhoto(null)}>
          <button type="button" className={viewer.lightboxClose} onClick={() => setPhoto(null)} aria-label={ui.photoGridClose}>
            <X aria-hidden />
          </button>
          <div className={viewer.lightboxContent} onClick={(e) => e.stopPropagation()}>
            <Image src={photos[photo]} alt={`${boat.name} ${photo + 1}`} fill sizes="100vw" className={viewer.lightboxImage} {...displayImageProps(photos[photo])} />
          </div>
          {count > 1 && (
            <>
              <button type="button" className={`${viewer.lightboxNav} ${viewer.lightboxPrev}`} onClick={(e) => { e.stopPropagation(); setPhoto((photo - 1 + count) % count) }} aria-label={text.prev}>
                <ChevronLeft aria-hidden />
              </button>
              <button type="button" className={`${viewer.lightboxNav} ${viewer.lightboxNext}`} onClick={(e) => { e.stopPropagation(); setPhoto((photo + 1) % count) }} aria-label={text.next}>
                <ChevronRight aria-hidden />
              </button>
              <span className={viewer.lightboxCounter}>
                {photo + 1} / {count}
              </span>
            </>
          )}
        </div>
      )}
    </div>,
    document.body
  )
}
