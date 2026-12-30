'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import ReviewCardExpand from './ReviewCardExpand'
import styles from './ReviewsSection.module.css'
import modalStyles from './home/ReviewModal.module.css'

export type ReviewListPhoto = { url: string; thumbUrl: string; width: number; height: number; alt: string }

export type ReviewListItem = {
  name: string
  dateLabel: string
  description: string
  rating: number
  avatarSrc?: string | null
  avatarLqip?: string
  /** Misafir yorumu (site üzerinden, tur sonrası davetle gelen). */
  key?: string
  photos?: ReviewListPhoto[]
  /** Metin otomatik çeviriyse orijinali. */
  original?: string | null
  /** "Otomatik çeviri · Orijinali İngilizce". */
  translatedNote?: string | null
}

/** RSC sınırından geçebilen (düz metin) etiketler. */
export type GuestReviewLabels = {
  photosTitle: string
  showOriginal: string
  showTranslation: string
  close: string
  prev: string
  next: string
}

type ReviewsListProps = {
  items: ReviewListItem[]
  verifiedGuestLabel: string
  loadMoreLabel: string
  readMoreLabel?: string
  closeLabel?: string
  pageSize?: number
  guestLabels?: GuestReviewLabels
}

type LightboxPhoto = ReviewListPhoto & { name: string; rating: number }

/** Misafir fotoğrafları için tam ekran görüntüleyici (ok tuşları, kaydırma, Escape). */
function PhotoLightbox({
  photos,
  index,
  onIndex,
  onClose,
  labels,
}: {
  photos: LightboxPhoto[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  labels: GuestReviewLabels
}) {
  const photo = photos[index]
  const [touchX, setTouchX] = useState<number | null>(null)
  const go = (delta: number) => onIndex((index + delta + photos.length) % photos.length)

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onIndex((index + 1) % photos.length)
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + photos.length) % photos.length)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [index, photos.length, onClose, onIndex])

  if (!photo) return null
  return (
    <div
      className="fixed inset-0 z-[1000] flex flex-col bg-[#0b0f14]/95"
      role="dialog"
      aria-modal
      aria-label={labels.photosTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const end = e.changedTouches[0]?.clientX
        if (touchX != null && end != null && Math.abs(end - touchX) > 50 && photos.length > 1) go(end < touchX ? 1 : -1)
        setTouchX(null)
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">{photo.name}</p>
          <p className="text-[13px] text-white/60 tabular-nums">
            <span className="text-[#f5a623]">{'★'.repeat(Math.round(photo.rating))}</span> · {index + 1}/{photos.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={labels.close}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6 sm:px-16" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.url} alt={photo.alt} className="max-h-full max-w-full rounded-md object-contain" />
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={labels.prev}
              className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={labels.next}
              className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex"
            >
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </>
        ) : null}
      </div>
    </div>
  )
}

/** İsimden deterministik pastel avatar rengi (referans siteyle aynı görünüm). */
function avatarPalette(name: string): { bg: string; fg: string } {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 360
  const hue = hash
  return {
    bg: `linear-gradient(135deg, hsl(${hue}, 70%, 94%), hsl(${hue}, 60%, 89%))`,
    fg: `hsl(${hue}, 55%, 28%)`,
  }
}

/** Anasayfadaki "yorumun tamamını oku" modalıyla aynı: isimden deterministik
    DOLU (koyu doygun) avatar rengi — modalda Google'ın kendi yorum kutusundaki
    gibi bold renkli daire + beyaz harf. */
function modalAvatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 360
  return `hsl(${hash}, 62%, 46%)`
}

/** Google'ın doğrulanmış-yorum mavi rozeti (referans site ile birebir aynı ikon). */
function VerifiedMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 22 22" aria-hidden focusable="false">
      <path
        fill="#1d9bf0"
        d="M20.396 11a3.49 3.49 0 0 0-2.008-3.062 3.47 3.47 0 0 0-.742-3.584 3.474 3.474 0 0 0-3.584-.742A3.47 3.47 0 0 0 11 1.604a3.46 3.46 0 0 0-3.053 2.008 3.47 3.47 0 0 0-1.902-.14c-.635.13-1.22.436-1.69.882a3.461 3.461 0 0 0-.734 3.584A3.49 3.49 0 0 0 1.604 11a3.496 3.496 0 0 0 2.017 3.062 3.471 3.471 0 0 0 .733 3.584 3.49 3.49 0 0 0 3.584.742A3.49 3.49 0 0 0 11 20.396a3.48 3.48 0 0 0 3.062-2.007 3.335 3.335 0 0 0 4.326-4.327A3.49 3.49 0 0 0 20.396 11M9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z"
      />
    </svg>
  )
}

/** Referans siteyle birebir aynı: metin yıldız karakteri, altın/gri renk. */
function StarRow({ value }: { value: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(value)))
  return (
    <div className={styles.stars} aria-label={`${filled} / 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} style={{ color: i < filled ? 'rgb(245, 166, 35)' : '#dcdce6' }}>
          ★
        </span>
      ))}
    </div>
  )
}

/** Referans siteyle birebir aynı "daha fazla göster" ok ikonu. */
function ChevronIcon() {
  return (
    <svg width="19" height="18" fill="none" viewBox="0 0 19 18" aria-hidden focusable="false">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M11.881 9 6.366 3.53l1.07-1.06L14.02 9l-6.584 6.53-1.07-1.06z"
        clipRule="evenodd"
      />
    </svg>
  )
}

export default function ReviewsList({
  items,
  verifiedGuestLabel,
  loadMoreLabel,
  readMoreLabel,
  closeLabel = 'Kapat',
  pageSize = 5,
  guestLabels,
}: ReviewsListProps) {
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null)
  const [photoIndex, setPhotoIndex] = useState<number | null>(null)
  const [showOriginal, setShowOriginal] = useState<Set<string>>(() => new Set())
  const visibleItems = items.slice(0, visibleCount)
  const hasMore = visibleCount < items.length

  // Tüm misafir fotoğrafları tek listede: şerit ve yorumlardaki küçük resimler aynı görüntüleyiciyi açar.
  const allPhotos: LightboxPhoto[] = []
  const photoStart = new Map<number, number>()
  items.forEach((it, i) => {
    if (!it.photos?.length) return
    photoStart.set(i, allPhotos.length)
    for (const p of it.photos) allPhotos.push({ ...p, name: it.name, rating: it.rating })
  })

  const textOf = (it: ReviewListItem, idx: number) =>
    it.original && showOriginal.has(it.key ?? String(idx)) ? it.original : it.description
  const toggleOriginal = (it: ReviewListItem, idx: number) =>
    setShowOriginal((prev) => {
      const k = it.key ?? String(idx)
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })

  const translationToggle = (it: ReviewListItem, idx: number) => {
    if (!it.original || !guestLabels) return null
    const on = showOriginal.has(it.key ?? String(idx))
    return (
      <span className="text-[13px] text-[#8a939d]">
        {it.translatedNote ? `${it.translatedNote} · ` : ''}
        <button type="button" data-testid="review-original-toggle" onClick={() => toggleOriginal(it, idx)} className="font-semibold text-[#2168b8] hover:underline">
          {on ? guestLabels.showTranslation : guestLabels.showOriginal}
        </button>
      </span>
    )
  }

  // Anasayfadaki "yorumun tamamını oku" modalıyla aynı mekanik: body'ye
  // eklenen bir portal konteyneri + Escape ile kapatma + arka plan kaydırmayı kilitleme.
  useEffect(() => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    setPortalEl(el)
    return () => {
      if (el.parentNode) el.parentNode.removeChild(el)
    }
  }, [])

  useEffect(() => {
    if (openIndex === null) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenIndex(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [openIndex])

  const openItem = openIndex != null ? (items[openIndex] ?? null) : null

  const modal =
    portalEl && openItem
      ? createPortal(
          <div
            className={`${modalStyles.overlay} ${modalStyles.overlayVisible}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpenIndex(null)
            }}
            role="dialog"
            aria-modal
            aria-label={openItem.name}
          >
            <div className={modalStyles.sheet}>
              <div className={modalStyles.sheetHandle} aria-hidden />
              <div className={modalStyles.sheetBody}>
                <div className={modalStyles.topRow}>
                  {openItem.avatarSrc ? (
                    <Image
                      src={openItem.avatarSrc}
                      alt={openItem.name}
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded-full object-cover"
                      placeholder={openItem.avatarLqip ? 'blur' : 'empty'}
                      blurDataURL={openItem.avatarLqip}
                    />
                  ) : (
                    <span
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white"
                      style={{ background: modalAvatarColor(openItem.name || 'A') }}
                      aria-hidden
                    >
                      {(openItem.name || '?').trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className={modalStyles.reviewerText}>
                    <p className={modalStyles.reviewerName}>{openItem.name}</p>
                    <StarRow value={openItem.rating} />
                    {openItem.dateLabel && (
                      <span className={modalStyles.dateLabel}>{openItem.dateLabel}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={modalStyles.closeBtn}
                    onClick={() => setOpenIndex(null)}
                    aria-label={closeLabel}
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </button>
                </div>

                <p className={modalStyles.fullText}>{textOf(openItem, openIndex ?? 0)}</p>
                <div className="mt-3">
                  {translationToggle(openItem, openIndex ?? 0)}
                </div>
              </div>
            </div>
          </div>,
          portalEl
        )
      : null

  const lightbox =
    portalEl && guestLabels && photoIndex != null && allPhotos.length > 0
      ? createPortal(
          <PhotoLightbox
            photos={allPhotos}
            index={photoIndex}
            onIndex={setPhotoIndex}
            onClose={() => setPhotoIndex(null)}
            labels={guestLabels}
          />,
          portalEl
        )
      : null

  return (
    <>
      {guestLabels && allPhotos.length > 0 ? (
        <div className="mb-8" data-testid="guest-photos">
          <h3 className="mb-3 text-[15px] font-bold text-[#131719]">{guestLabels.photosTitle}</h3>
          <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {allPhotos.slice(0, 24).map((p, i) => (
              <button
                key={`${p.thumbUrl}-${i}`}
                type="button"
                onClick={() => setPhotoIndex(i)}
                className="relative h-28 w-28 shrink-0 snap-start overflow-hidden rounded-lg bg-[#eef1f4] sm:h-32 sm:w-32"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.thumbUrl} alt={p.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 hover:scale-105" />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.list}>
        {visibleItems.map((it, idx) => {
          const initial = (it.name || '?').trim().charAt(0).toUpperCase()
          const palette = avatarPalette(it.name || 'A')

          return (
            <div key={`${it.name}-${idx}`} className={styles.review}>
              <div
                className={styles.reviewAvatarWrap}
                style={!it.avatarSrc ? { background: palette.bg, color: palette.fg } : undefined}
              >
                {it.avatarSrc ? (
                  <Image
                    src={it.avatarSrc}
                    alt={it.name}
                    width={44}
                    height={44}
                    className={styles.reviewAvatarImg}
                    placeholder={it.avatarLqip ? 'blur' : 'empty'}
                    blurDataURL={it.avatarLqip}
                  />
                ) : (
                  initial
                )}
              </div>

              <div className={styles.reviewBody}>
                <span className={styles.nameRow}>
                  <strong className={styles.reviewerName}>{it.name}</strong>
                  <VerifiedMark />
                </span>
                <StarRow value={it.rating} />
                <span className={styles.metaRow}>
                  {it.dateLabel ? `${it.dateLabel} · ${verifiedGuestLabel}` : verifiedGuestLabel}
                </span>
                <ReviewCardExpand
                  text={textOf(it, idx)}
                  readMoreLabel={readMoreLabel}
                  onReadMore={() => setOpenIndex(idx)}
                />
                {translationToggle(it, idx)}
                {it.photos?.length ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {it.photos.slice(0, 4).map((p, pi) => (
                      <button
                        key={p.thumbUrl}
                        type="button"
                        onClick={() => setPhotoIndex((photoStart.get(idx) ?? 0) + pi)}
                        className="relative h-16 w-16 overflow-hidden rounded-md bg-[#eef1f4]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.thumbUrl} alt={p.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                        {pi === 3 && it.photos!.length > 4 ? (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-[14px] font-bold text-white">
                            +{it.photos!.length - 4}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>

      {hasMore && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.loadMore}
            onClick={() => setVisibleCount((c) => Math.min(c + pageSize, items.length))}
          >
            <span>{loadMoreLabel}</span>
            <ChevronIcon />
          </button>
        </div>
      )}

      {modal}
      {lightbox}
    </>
  )
}
