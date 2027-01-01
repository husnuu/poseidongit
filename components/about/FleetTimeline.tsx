'use client'

import { useState } from 'react'
import Image from 'next/image'
import TabBar from '@/components/ui/TabBar'
import styles from './About.module.css'

export type FleetTimelineBoat = {
  year?: string | null
  name?: string | null
  description?: string | null
  imageUrl: string | null
  imageAlt?: string | null
}

/** Filo: yıllar sekme, seçilen yılın teknesi fotoğrafı ve hikayesiyle altında. */
export default function FleetTimeline({
  boats,
  noImageLabel,
  label,
}: {
  boats: FleetTimelineBoat[]
  noImageLabel: string
  label: string
}) {
  const [active, setActive] = useState(0)
  if (boats.length === 0) return null

  return (
    <>
      <TabBar
        large
        label={label}
        active={active}
        onSelect={setActive}
        tabs={boats.map((b, i) => ({ id: `tekne-${i}`, content: b.year?.trim() || b.name?.trim() || i + 1 }))}
      />
      {/* Bütün tekneler sayfada durur, yalnızca seçili olan görünür. */}
      {boats.map((boat, i) => (
        <article
          key={i}
          role="tabpanel"
          id={`panel-tekne-${i}`}
          aria-labelledby={`sekme-tekne-${i}`}
          hidden={i !== active}
          className={styles.boat}
        >
          <div className={styles.boatPhoto}>
            {boat.imageUrl ? (
              <Image
                src={boat.imageUrl}
                alt={boat.imageAlt || boat.name || ''}
                fill
                sizes="(max-width: 1023px) 100vw, 660px"
              />
            ) : (
              <span>{noImageLabel}</span>
            )}
          </div>
          <div>
            {boat.name ? <h3 className={styles.boatName}>{boat.name.trim()}</h3> : null}
            {boat.description ? <p className={styles.boatText}>{boat.description}</p> : null}
          </div>
        </article>
      ))}
    </>
  )
}
