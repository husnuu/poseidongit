'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { PortableText } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/react'
import type { PortableTextComponents } from '@portabletext/react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import styles from './TourDescriptionExpandable.module.css'

interface TourDescriptionExpandableProps {
  description: PortableTextBlock[]
  locale?: SiteLocale
  heading?: string
  /** "Daha fazla" bağlantısının metni; verilmezse tur metni kullanılır. */
  showMoreLabel?: string
}

/** Boş paragraflar atlanır. */
const plainComponents: Partial<PortableTextComponents> = {
  block: {
    normal: ({ children, value }) => {
      const text = (value?.children as Array<{ text?: string }> | undefined)?.map((c) => c.text ?? '').join('').trim()
      return text ? <p className={styles.plainParagraph}>{children}</p> : null
    },
  },
}

export default function TourDescriptionExpandable({
  description,
  locale,
  heading: headingProp,
  showMoreLabel,
}: TourDescriptionExpandableProps) {
  const tourUi = useMemo(() => getTourPageUi(locale ?? 'tr'), [locale])
  const heading = headingProp ?? tourUi.tourDescriptionHeading
  const showMore = showMoreLabel ?? tourUi.tourDescriptionShowMore
  const [modalOpen, setModalOpen] = useState(false)
  const [portalEl, setPortalEl] = useState<HTMLElement | null>(null)

  const hasContent = useMemo(
    () => Array.isArray(description) && description.length > 0,
    [description]
  )

  useEffect(() => {
    const el = document.createElement('div')
    el.id = 'tour-desc-portal'
    document.body.appendChild(el)
    setPortalEl(el)
    return () => {
      if (el.parentNode) el.parentNode.removeChild(el)
    }
  }, [])

  useEffect(() => {
    if (!modalOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setModalOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [modalOpen])

  if (!hasContent) return null

  const modal = portalEl
    ? createPortal(
        <div
          className={`siteFontScope ${styles.overlay} ${modalOpen ? styles.overlayVisible : ''}`}
          onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false) }}
          role="dialog"
          aria-modal
          aria-hidden={!modalOpen}
          aria-label={heading}
        >
          <div className={styles.sheet}>
            <div className={styles.sheetHandle} aria-hidden />

            <div className={styles.sheetHeader}>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setModalOpen(false)}
                aria-label="Kapat"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className={styles.sheetBody}>
              <h2 className={styles.sheetTitle}>{heading}</h2>
              <PortableText value={description} components={plainComponents} />
            </div>
          </div>
        </div>,
        portalEl
      )
    : null

  return (
    <>
      <div>
        <h2 className="tourSectionHeading">{heading}</h2>

        <div className={`${styles.content} ${styles.contentCollapsed}`}>
          <PortableText value={description} components={plainComponents} />
          <div className={styles.fade} aria-hidden />
        </div>

        <button
          type="button"
          className={styles.toggle}
          onClick={() => setModalOpen(true)}
        >
          <span className="more-link-label">{showMore}</span>
          <span className={styles.toggleIcon} aria-hidden>
            {/* Referanstaki ince "˅" — önceki dolu ok yerine. */}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M6 9.5l6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
      </div>

      {modal}
    </>
  )
}
