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
import type { PrivateBoatImage, PrivateBoatOption } from '@/lib/sanity/privateBoats'
import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import styles from './BoatSelect.module.css'
import wizardStyles from './booking.module.css'

/** Sanity CDN görselini istenen boyutta ister. */
export function sanityImageSized(url: string, params: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}${params}&auto=format`
}

/** Sanity görsel adresindeki boyuttan (…-922x2000.jpg) en/boy oranı; bulunamazsa null. */
function imageAspect(url: string): number | null {
  const m = /-(\d+)x(\d+)\.[a-z0-9]+(?:\?|$)/i.exec(url)
  if (!m) return null
  const w = Number(m[1])
  const h = Number(m[2])
  return w > 0 && h > 0 ? w / h : null
}

/** Dikey fotoğraf en fazla bu orana (3:4) kırpılır; daha uzunsa yalnız fazlası (gökyüzü/zemin) kesilir. */
const PORTRAIT_MIN_ASPECT = 3 / 4

/** Dar ekran (mobil alt pencere) — fotoğraflar ızgara yerine kaydırılabilir şeritte gösterilir. */
function useNarrowScreen(query = '(max-width: 560px)'): boolean {
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setNarrow(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])
  return narrow
}

interface PhotoCarouselProps {
  images: PrivateBoatImage[]
  boatName: string
  /** Görüntüleyici kapanınca şerit en son bakılan fotoğrafa kayar (her kapanışta yeni nesne). */
  sync: { index: number } | null
  onOpen: (index: number) => void
  ui: BookingWizardUi
}

/**
 * Mobil fotoğraf şeridi: parmakla kaydırılır, her fotoğraf tam genişlikte.
 * Dikey fotoğraflar ortada en fazla 3:4 çerçevede, yanları aynı fotoğrafın bulanık hâliyle dolu.
 */
function PhotoCarousel({ images, boatName, sync, onOpen, ui }: PhotoCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const el = trackRef.current
    if (!el || sync === null) return
    el.scrollTo({ left: sync.index * el.clientWidth })
    setIndex(sync.index)
  }, [sync])

  const onScroll = () => {
    const el = trackRef.current
    if (!el || el.clientWidth === 0) return
    setIndex(Math.min(images.length - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))))
  }

  return (
    <div className={styles.carousel}>
      <div ref={trackRef} className={styles.carouselTrack} onScroll={onScroll}>
        {images.map((img, i) => {
          const aspect = imageAspect(img.url)
          const portrait = aspect !== null && aspect < 0.95
          return (
            <button
              key={img.url}
              type="button"
              className={styles.slide}
              onClick={() => onOpen(i)}
              aria-label={ui.boatPhotoAlt(boatName, i + 1)}
            >
              {portrait && (
                <img className={styles.slideBackdrop} src={sanityImageSized(img.url, 'w=64&blur=20')} alt="" aria-hidden />
              )}
              {portrait ? (
                <span className={styles.slideFrame} style={{ aspectRatio: String(Math.max(aspect, PORTRAIT_MIN_ASPECT)) }}>
                  <img
                    src={sanityImageSized(img.url, 'h=800&fit=max')}
                    alt={img.alt || ui.boatPhotoAlt(boatName, i + 1)}
                    loading={i < 2 ? 'eager' : 'lazy'}
                  />
                </span>
              ) : (
                <img
                  className={styles.slideCover}
                  src={sanityImageSized(img.url, 'w=900&h=675&fit=crop')}
                  alt={img.alt || ui.boatPhotoAlt(boatName, i + 1)}
                  loading={i < 2 ? 'eager' : 'lazy'}
                />
              )}
            </button>
          )
        })}
      </div>
      {images.length > 1 && (
        <span className={styles.carouselCount} aria-hidden>
          {index + 1} / {images.length}
        </span>
      )}
    </div>
  )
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
  const [carouselSync, setCarouselSync] = useState<{ index: number } | null>(null)
  const narrow = useNarrowScreen()
  const touchStartX = useRef<number | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const open = boat !== null
  const images = boat?.images ?? []

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) {
      setLightboxIndex(null)
      setCarouselSync(null)
    }
  }, [open])

  /** Görüntüleyiciyi kapatır; mobil şerit en son bakılan fotoğrafa kayar. */
  const closeLightbox = useCallback(() => {
    if (lightboxIndex !== null) setCarouselSync({ index: lightboxIndex })
    setLightboxIndex(null)
  }, [lightboxIndex])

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
          closeLightbox()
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
  }, [open, lightboxIndex, onClose, step, closeLightbox])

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
            {narrow && images.length > 0 && (
              <PhotoCarousel images={images} boatName={boat.name} sync={carouselSync} onOpen={setLightboxIndex} ui={ui} />
            )}

            {!narrow && grid.length > 0 && (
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
            if (e.target === e.currentTarget) closeLightbox()
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches.length === 1 ? e.touches[0].clientX : null
          }}
          onTouchEnd={(e) => {
            const start = touchStartX.current
            touchStartX.current = null
            if (start === null || images.length < 2) return
            const dx = e.changedTouches[0].clientX - start
            if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1)
          }}
        >
          <button type="button" className={styles.lightboxClose} onClick={closeLightbox} aria-label={ui.modalCloseAria}>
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
