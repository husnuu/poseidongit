'use client'

/* eslint-disable @next/next/no-img-element -- Sanity CDN görselleri, boyut URL parametresiyle */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Anchor,
  BedDouble,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  Ruler,
  Bath,
  Users,
  X,
} from 'lucide-react'
import type { PrivateBoatOption } from '@/lib/sanity/privateBoats'
import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import styles from './BoatSelect.module.css'
import wizardStyles from './booking.module.css'

/** Sanity CDN görselini istenen boyutta ister. */
export function sanityImageSized(url: string, params: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}${params}&auto=format`
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Tab tuşunu verilen kutu içinde tutar. */
function trapTab(e: KeyboardEvent, box: HTMLElement | null) {
  if (e.key !== 'Tab' || !box) return
  const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE))
  if (items.length === 0) return
  const first = items[0]
  const last = items[items.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

interface BoatDetailsDialogProps {
  boat: PrivateBoatOption | null
  onClose: () => void
  /** Pencereden "Bu tekneyi seç" — tekne seçilemiyorsa (kapasite / kapalı gün) verilmez. */
  onChoose?: (key: string) => void
  ui: BookingWizardUi
}

/**
 * Tekne detayları: fotoğraflar, olanaklar, teknik özellikler. Rezervasyon
 * sihirbazının üstünde açılır; Esc yalnızca bu pencereyi (ya da açıksa
 * fotoğraf görüntüleyiciyi) kapatır, sihirbazı değil.
 */
export default function BoatDetailsDialog({ boat, onClose, onChoose, ui }: BoatDetailsDialogProps) {
  const [mounted, setMounted] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const open = boat !== null
  const images = boat?.images ?? []

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) setLightboxIndex(null)
  }, [open])

  const step = useCallback(
    (delta: number) => {
      setLightboxIndex((i) => (i === null || images.length === 0 ? i : (i + delta + images.length) % images.length))
    },
    [images.length]
  )

  // Klavye: capture aşamasında dinlenir ki Esc sihirbazın kendi (window) dinleyicisine ulaşmasın.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (lightboxIndex !== null) {
        if (e.key === 'Escape') {
          e.stopPropagation()
          setLightboxIndex(null)
        } else if (e.key === 'ArrowLeft') step(-1)
        else if (e.key === 'ArrowRight') step(1)
        else trapTab(e, lightboxRef.current)
        return
      }
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      trapTab(e, dialogRef.current)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, lightboxIndex, onClose, step])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  useEffect(() => {
    if (lightboxIndex !== null) lightboxRef.current?.querySelector<HTMLElement>('button')?.focus()
  }, [lightboxIndex === null]) // eslint-disable-line react-hooks/exhaustive-deps -- yalnızca açılışta odakla

  if (!mounted || !boat) return null

  const grid = images.length >= 5 ? images.slice(0, 5) : images.length >= 3 ? images.slice(0, 3) : images
  const hiddenCount = images.length - grid.length
  const gridClass =
    grid.length === 1
      ? styles.photoGridSingle
      : grid.length === 2
        ? styles.photoGridTwo
        : grid.length === 3
          ? styles.photoGridThree
          : ''

  const specs: { icon: typeof Users; label: string; value: string }[] = [
    ...(boat.buildYear ? [{ icon: CalendarDays, label: ui.boatSpecBuildYear, value: String(boat.buildYear) }] : []),
    ...(boat.capacity ? [{ icon: Users, label: ui.boatSpecCapacity, value: String(boat.capacity) }] : []),
    ...(boat.cabins ? [{ icon: BedDouble, label: ui.boatSpecCabins, value: String(boat.cabins) }] : []),
    ...(boat.wc ? [{ icon: Bath, label: ui.boatSpecWc, value: boat.wc }] : []),
    ...(boat.length ? [{ icon: Ruler, label: ui.boatSpecLength, value: boat.length }] : []),
    ...(boat.crew ? [{ icon: Anchor, label: ui.boatSpecCrew, value: boat.crew }] : []),
  ]

  const titleId = `boat-details-${boat.key}`

  return createPortal(
    <>
      <div
        className={styles.dialogOverlay}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        <div ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <div className={styles.dialogHeader}>
            <h2 id={titleId} className={styles.dialogTitle}>
              {boat.name}
            </h2>
            <button ref={closeBtnRef} type="button" className={styles.iconBtn} onClick={onClose} aria-label={ui.modalCloseAria}>
              <X width={20} height={20} aria-hidden />
            </button>
          </div>

          <div className={styles.dialogBody}>
            {grid.length > 0 && (
              <div className={`${styles.photoGrid} ${gridClass}`}>
                {grid.map((img, i) => (
                  <button
                    key={img.url}
                    type="button"
                    className={`${styles.photoBtn} ${i === 0 ? styles.photoMain : ''} ${i >= 3 ? styles.photoExtra : ''}`}
                    onClick={() => setLightboxIndex(i)}
                    aria-label={ui.boatPhotoAlt(boat.name, i + 1)}
                  >
                    <img
                      src={sanityImageSized(img.url, i === 0 ? 'w=900&h=640&fit=crop' : 'w=420&h=320&fit=crop')}
                      alt={img.alt || ui.boatPhotoAlt(boat.name, i + 1)}
                      loading={i === 0 ? 'eager' : 'lazy'}
                    />
                  </button>
                ))}
                {hiddenCount > 0 && (
                  <button type="button" className={styles.allPhotosBtn} onClick={() => setLightboxIndex(0)}>
                    <Images width={16} height={16} aria-hidden />
                    {ui.boatAllPhotos(hiddenCount)}
                  </button>
                )}
              </div>
            )}

            {boat.amenities.length > 0 && (
              <section className={styles.dialogSection}>
                <h3 className={styles.dialogSectionTitle}>{ui.boatAmenitiesTitle}</h3>
                <ul className={styles.amenityList}>
                  {boat.amenities.map((a) => (
                    <li key={a}>
                      <Check width={18} height={18} aria-hidden />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {specs.length > 0 && (
              <section className={styles.dialogSection}>
                <h3 className={styles.dialogSectionTitle}>{ui.boatSpecsTitle}</h3>
                <ul className={styles.specList}>
                  {specs.map(({ icon: Icon, label, value }) => (
                    <li key={label}>
                      <Icon width={18} height={18} aria-hidden />
                      <span>
                        {label}: <strong>{value}</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {onChoose && (
            <div className={styles.dialogFooter}>
              <button type="button" className={wizardStyles.stepBtnPrimary} onClick={() => onChoose(boat.key)}>
                {ui.boatChoose}
              </button>
            </div>
          )}
        </div>
      </div>

      {lightboxIndex !== null && images[lightboxIndex] && (
        <div
          ref={lightboxRef}
          className={styles.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label={ui.boatPhotoAlt(boat.name, lightboxIndex + 1)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIndex(null)
          }}
        >
          <button type="button" className={styles.lightboxClose} onClick={() => setLightboxIndex(null)} aria-label={ui.modalCloseAria}>
            <X width={22} height={22} aria-hidden />
          </button>
          {images.length > 1 && (
            <button type="button" className={`${styles.lightboxNav} ${styles.lightboxPrev}`} onClick={() => step(-1)} aria-label={ui.boatPhotoPrev}>
              <ChevronLeft width={24} height={24} aria-hidden />
            </button>
          )}
          <img
            src={sanityImageSized(images[lightboxIndex].url, 'w=1600&fit=max')}
            alt={images[lightboxIndex].alt || ui.boatPhotoAlt(boat.name, lightboxIndex + 1)}
          />
          {images.length > 1 && (
            <button type="button" className={`${styles.lightboxNav} ${styles.lightboxNext}`} onClick={() => step(1)} aria-label={ui.boatPhotoNext}>
              <ChevronRight width={24} height={24} aria-hidden />
            </button>
          )}
          <p className={styles.lightboxCounter} aria-live="polite">
            {lightboxIndex + 1} / {images.length}
          </p>
        </div>
      )}
    </>,
    document.body
  )
}
