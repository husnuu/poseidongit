'use client'

import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import PoseidonHead from '@/components/icons/PoseidonHead'
import type { SiteLocale } from '@/lib/i18n/config'
import type { TourMapPoint } from '@/lib/tourMeetingPoint'
import styles from './TourMeetingMap.module.css'

const TEXT: Record<SiteLocale, { title: string; explore: string; open: string }> = {
  tr: { title: 'Buluşma noktası haritası', explore: 'Haritada gezin', open: 'Yol tarifi al' },
  en: { title: 'Meeting point map', explore: 'Explore the map', open: 'Get directions' },
  de: { title: 'Karte zum Treffpunkt', explore: 'Karte erkunden', open: 'Route planen' },
  ru: { title: 'Карта места встречи', explore: 'Открыть карту', open: 'Проложить маршрут' },
}

/**
 * Buluşma noktası haritası. İlk görünüm sabittir ve tam ortasında kendi işaretimiz durur;
 * dokununca gezilebilen Google haritası (Sanity'deki yerleştirme adresi) açılır. Gezilen
 * haritada işaret Google'ındır, çünkü üstteki işaret harita kaydıkça yerinde kalırdı.
 */
export default function TourMeetingMap({
  map,
  label,
  mapHref,
  locale,
}: {
  map: TourMapPoint
  label: string
  mapHref: string | null
  locale: SiteLocale
}) {
  const [live, setLive] = useState(false)
  const text = TEXT[locale]
  const still = `https://maps.google.com/maps?ll=${map.lat},${map.lng}&z=16&hl=${locale}&output=embed`

  return (
    <div className={styles.map}>
      <iframe
        key={live ? 'live' : 'still'}
        src={live ? map.embedUrl : still}
        title={text.title}
        className={live ? styles.frame : `${styles.frame} ${styles.still}`}
        tabIndex={live ? 0 : -1}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      {!live && (
        <>
          <button type="button" className={styles.cover} onClick={() => setLive(true)} aria-label={text.explore} />
          <div className={styles.marker} aria-hidden>
            <span className={styles.label}>{label}</span>
            <span className={styles.pin}>
              <svg viewBox="0 0 60 76" width="60" height="76">
                <path
                  d="M30 74.5C27 74.5 3 49 3 30a27 27 0 0 1 54 0c0 19-24 44.5-27 44.5Z"
                  fill="var(--primary, #2168b8)"
                  stroke="#fff"
                  strokeWidth="3"
                />
                <PoseidonHead cx={30} cy={30} height={40} />
              </svg>
            </span>
            <span className={styles.pulse} />
          </div>
          {mapHref ? (
            <a href={mapHref} target="_blank" rel="noopener noreferrer" className={styles.open}>
              {text.open}
              <ExternalLink aria-hidden strokeWidth={2.2} />
            </a>
          ) : null}
        </>
      )}
    </div>
  )
}
