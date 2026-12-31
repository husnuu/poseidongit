'use client'

import { useCallback, useState, useMemo, useRef } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import YachtHeroBadgeOverlay from '@/components/yacht/YachtHeroBadgeOverlay'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import { useWishlist } from '@/lib/wishlist/WishlistContext'
import SharePopup from '@/components/ui/SharePopup'
import styles from './PhotoGrid.module.css'
import { displayImageProps } from '@/lib/sanityImage'
import { Image as ImageIcon, Heart, Play, Share } from 'lucide-react'

import type { TourHeroVideo } from '@/lib/tourVideo'

const TourVideoModal = dynamic(() => import('./TourVideoModal'), { ssr: false })

export interface PhotoGridImage {
  src: string
  blurDataURL?: string | null
  alt: string
}

const ACTION_LABELS: Record<SiteLocale, { share: string; wishlist: string }> = {
  tr: { share: 'Paylaş', wishlist: 'Favorilere ekle' },
  en: { share: 'Share', wishlist: 'Add to wishlist' },
  de: { share: 'Teilen', wishlist: 'Zur Merkliste hinzufügen' },
  ru: { share: 'Поделиться', wishlist: 'Добавить в избранное' },
}

interface PhotoGridProps {
  images: PhotoGridImage[]
  tourTitle: string
  /** Yat detay: ana görsel üzerinde şerit rozetler (tur «En Popüler» stili) */
  heroBadges?: string[]
  /** RSC sınırında `tourUi` nesnesi (içinde fonksiyonlar) geçirilemez; yalnızca locale. */
  locale?: SiteLocale
  /** Wishlist + paylaşım linki için: öğe kimliği/slug'ı ve kısa açıklaması */
  tourId?: string | null
  tourSlug?: string | null
  tourDescription?: string | null
  /** Wishlist'e hangi tür olarak kaydedilsin (varsayılan: 'tour') */
  itemType?: 'tour' | 'yacht'
  /** Tur dışı öğeler (ör. yat) için tam sayfa yolu — verilirse tourSlug'dan
      `/tur/...` üretmek yerine doğrudan bu yol kullanılır. */
  itemPath?: string | null
  /** Varsa galeride "Videoyu izle" düğmesi çıkar. */
  video?: TourHeroVideo | null
}

export default function PhotoGrid({
  images,
  tourTitle,
  heroBadges,
  locale,
  tourId,
  tourSlug,
  tourDescription,
  itemType = 'tour',
  itemPath,
  video,
}: PhotoGridProps) {
  const safeLocale = locale ?? 'tr'
  const tourUi = useMemo(() => getTourPageUi(safeLocale), [safeLocale])
  const actionUi = ACTION_LABELS[safeLocale] ?? ACTION_LABELS.tr
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [shareOpen, setShareOpen] = useState(false)
  const [videoOpen, setVideoOpen] = useState(false)
  const closeVideo = useCallback(() => setVideoOpen(false), [])
  const { isSaved, toggle } = useWishlist()
  const mobileScrollRef = useRef<HTMLDivElement>(null)
  const [activeMobileIndex, setActiveMobileIndex] = useState(0)

  const { mainImage, rightImages, hasMainImage } = useMemo(() => {
    const main = images[0]
    const right = images.slice(1, 5)
    return {
      mainImage: main,
      rightImages: right,
      hasMainImage: !!main?.src,
    }
  }, [images])

  const handleMobileScroll = () => {
    const el = mobileScrollRef.current
    if (!el || images.length <= 1) return
    const idx = Math.round(el.scrollLeft / el.clientWidth)
    setActiveMobileIndex(Math.max(0, Math.min(images.length - 1, idx)))
  }

  const wishlistId = tourId || tourSlug || null
  const saved = wishlistId ? isSaved(wishlistId) : false
  const tourHref = itemPath
    ? withLocalePath(safeLocale, itemPath)
    : tourSlug
      ? withLocalePath(safeLocale, `/tur/${tourSlug}`)
      : null

  const openLightbox = (index: number) => {
    setLightboxIndex(index)
    setLightboxOpen(true)
    document.body.style.overflow = 'hidden'
  }

  const closeLightbox = () => {
    setLightboxOpen(false)
    document.body.style.overflow = ''
  }

  const nextImage = (e: React.MouseEvent) => {
    e.stopPropagation()
    setLightboxIndex((prev) => (prev + 1) % images.length)
  }

  const prevImage = (e: React.MouseEvent) => {
    e.stopPropagation()
    setLightboxIndex((prev) => (prev - 1 + images.length) % images.length)
  }

  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!wishlistId) return
    toggle({
      id: wishlistId,
      type: itemType,
      title: tourTitle,
      imageUrl: mainImage?.src ?? null,
      priceLabel: null,
      href: tourHref ?? '#',
    })
  }

  if (!hasMainImage) return null

  const actionButtons = (
    <>
      <button
        type="button"
        className={styles.actionBtn}
        onClick={(e) => {
          e.stopPropagation()
          setShareOpen(true)
        }}
        aria-label={actionUi.share}
      >
        <Share className={styles.actionIcon} strokeWidth={2} aria-hidden />
      </button>
      {wishlistId && (
        <button
          type="button"
          className={`${styles.actionBtn} ${saved ? styles.actionBtnSaved : ''}`}
          onClick={handleWishlistToggle}
          aria-pressed={saved}
          aria-label={actionUi.wishlist}
        >
          <Heart className={styles.actionIcon} strokeWidth={2} fill={saved ? 'currentColor' : 'none'} aria-hidden />
        </button>
      )}
    </>
  )

  const openVideo = (e: React.MouseEvent) => {
    e.stopPropagation()
    setVideoOpen(true)
  }

  // "Videoyu en başta göster" açıkken ilk karenin ortasındaki büyük oynat düğmesi.
  const firstTilePlay = video?.showFirst ? (
    <button type="button" className={styles.bigPlay} onClick={openVideo} aria-label={tourUi.photoGridWatchVideo}>
      <Play className={styles.bigPlayIcon} strokeWidth={2} fill="currentColor" aria-hidden />
    </button>
  ) : null

  return (
    <>
      <div className={styles.wrapper}>
        <div className={styles.wrapperInner}>
        {/* DESKTOP: sol tarafta tek büyük görsel + sağda 2x2 küçük görsel — referans
            siteki gibi paylaş/favori/tümünü-gör hepsi sağ-alt karoda tek satırda. */}
        <div className={styles.desktopGrid}>
          <div
            className={styles.main}
            onClick={() => openLightbox(0)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && openLightbox(0)}
            aria-label={tourUi.photoGridOpenGallery}
          >
            <Image
              src={mainImage.src}
              alt={tourTitle}
              fill
              className={styles.gridImage}
              placeholder={mainImage.blurDataURL ? 'blur' : 'empty'}
              blurDataURL={mainImage.blurDataURL ?? undefined}
              sizes="50vw"
              {...displayImageProps(mainImage.src)}
            />
            {heroBadges && heroBadges.length > 0 ? (
              <div className={styles.mainBadgeLayer}>
                <YachtHeroBadgeOverlay badges={heroBadges} locale={safeLocale} />
              </div>
            ) : null}
            {firstTilePlay}
          </div>

          {rightImages.map((image, index) => {
            const hasImage = !!image?.src
            if (!hasImage) return null
            return (
              <div
                key={`thumb-${index}`}
                className={styles.thumb}
                onClick={() => openLightbox(index + 1)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) =>
                  e.key === 'Enter' && openLightbox(index + 1)
                }
                aria-label={tourUi.photoGridOpenGallery}
              >
                <Image
                  src={image.src}
                  alt={`${tourTitle} - ${index + 2}`}
                  fill
                  className={styles.gridImage}
                  placeholder={image.blurDataURL ? 'blur' : 'empty'}
                  blurDataURL={image.blurDataURL ?? undefined}
                  sizes="25vw"
                  {...displayImageProps(image.src)}
                />
              </div>
            )
          })}

          {/* Karolardan bağımsız: düğmeler tek satırda, gerekirse komşu karonun üstüne taşar. */}
          <div className={styles.desktopControls}>
            {actionButtons}
            {video && (
              <button type="button" className={styles.viewAllButton} onClick={openVideo}>
                <Play className={styles.viewAllIcon} strokeWidth={2} aria-hidden />
                {tourUi.photoGridWatchVideo}
              </button>
            )}
            <button type="button" className={styles.viewAllButton} onClick={() => openLightbox(0)}>
              <ImageIcon className={styles.viewAllIcon} strokeWidth={2} aria-hidden />
              {images.length > 5 ? tourUi.photoGridSeeAllWithExtra(images.length - 5) : tourUi.photoGridSeeAll}
            </button>
          </div>
        </div>

        {/* MOBİL: tüm fotoğraflar arasında kaydırmalı (swipe) tek şerit + altta nokta
            göstergesi, sağ-üstte paylaş/favori, sağ-altta kompakt fotoğraf sayacı
            (referans siteki gibi — "TÜM FOTOĞRAFLARI GÖR" yazısı yerine sade rakam). */}
        <div className={styles.mobileCarouselWrap}>
          <div
            ref={mobileScrollRef}
            onScroll={handleMobileScroll}
            className={styles.mobileCarousel}
          >
            {images.map((image, index) => (
              <div
                key={`mobile-${index}`}
                className={styles.mobileSlide}
                onClick={() => openLightbox(index)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && openLightbox(index)}
                aria-label={tourUi.photoGridOpenGallery}
              >
                <Image
                  src={image.src}
                  alt={`${tourTitle} - ${index + 1}`}
                  fill
                  className={styles.gridImage}
                  placeholder={image.blurDataURL ? 'blur' : 'empty'}
                  blurDataURL={image.blurDataURL ?? undefined}
                  sizes="100vw"
                  priority={index === 0}
                  {...displayImageProps(image.src)}
                />
                {index === 0 && heroBadges && heroBadges.length > 0 ? (
                  <div className={styles.mainBadgeLayer}>
                    <YachtHeroBadgeOverlay badges={heroBadges} locale={safeLocale} />
                  </div>
                ) : null}
                {index === 0 ? firstTilePlay : null}
              </div>
            ))}
          </div>
          <div className={styles.mobileActionButtons}>{actionButtons}</div>
          {video && (
            <button
              type="button"
              className={styles.mobileVideoBtn}
              onClick={openVideo}
              aria-label={tourUi.photoGridWatchVideo}
            >
              <Play className={styles.mobileCountIcon} strokeWidth={2} aria-hidden />
            </button>
          )}
          {images.length > 1 && (
            <button
              type="button"
              className={styles.mobileCountBadge}
              onClick={(e) => {
                e.stopPropagation()
                openLightbox(activeMobileIndex)
              }}
              aria-label={tourUi.photoGridMobileSeeAllWithCount(images.length)}
            >
              <ImageIcon className={styles.mobileCountIcon} strokeWidth={2} aria-hidden />
              {images.length}
            </button>
          )}
          {images.length > 1 && (
            <div className={styles.mobileDots} aria-hidden>
              {images.map((_, i) => (
                <span
                  key={i}
                  className={`${styles.dot} ${i === activeMobileIndex ? styles.dotActive : ''}`}
                />
              ))}
            </div>
          )}
        </div>
        </div>
      </div>

      {video && videoOpen && (
        <TourVideoModal
          video={video}
          title={tourTitle}
          closeLabel={tourUi.photoGridClose}
          notSupportedLabel={tourUi.videoNotSupported}
          onClose={closeVideo}
        />
      )}

      {shareOpen && (
        <SharePopup
          title={tourTitle}
          description={tourDescription}
          imageUrl={mainImage?.src}
          path={tourHref}
          locale={safeLocale}
          onClose={() => setShareOpen(false)}
        />
      )}

      {/* Lightbox */}
      {lightboxOpen && images[lightboxIndex]?.src && (
        <div
          className={styles.lightboxOverlay}
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={tourUi.photoGridLightboxAria}
        >
          <button
            type="button"
            onClick={closeLightbox}
            className={styles.lightboxClose}
            aria-label={tourUi.photoGridClose}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M18 6L6 18M6 6L18 18"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div
            className={styles.lightboxContent}
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={images[lightboxIndex].src}
              alt={images[lightboxIndex].alt}
              fill
              className={styles.lightboxImage}
              sizes="(max-width: 768px) 100vw, min(2560px, 96vw)"
              priority
              {...displayImageProps(images[lightboxIndex].src)}
            />
          </div>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevImage}
                className={`${styles.lightboxNav} ${styles.lightboxPrev}`}
                aria-label={tourUi.photoGridPrev}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M15 18L9 12L15 6"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={nextImage}
                className={`${styles.lightboxNav} ${styles.lightboxNext}`}
                aria-label={tourUi.photoGridNext}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M9 18L15 12L9 6"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </>
          )}

          <div className={styles.lightboxCounter}>
            {lightboxIndex + 1} / {images.length}
          </div>
        </div>
      )}
    </>
  )
}
