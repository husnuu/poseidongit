'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { TourHeroVideo } from '@/lib/tourVideo'
import styles from './TourVideoModal.module.css'

interface TourVideoModalProps {
  video: TourHeroVideo
  title: string
  closeLabel: string
  notSupportedLabel: string
  onClose: () => void
}

/** "Videoyu izle" penceresi. Oynatıcı yalnızca açılınca yüklenir (sayfa açılışını yavaşlatmaz). */
export default function TourVideoModal({ video, title, closeLabel, notSupportedLabel, onClose }: TourVideoModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [onClose])

  return createPortal(
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}>
        <X width={22} height={22} strokeWidth={2} aria-hidden />
      </button>
      <figure className={`${styles.figure} ${video.vertical ? styles.vertical : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className={styles.player}>
          {video.kind === 'embed' ? (
            <iframe
              src={video.src}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <video src={video.src} poster={video.poster ?? undefined} controls autoPlay playsInline>
              {notSupportedLabel}
            </video>
          )}
        </div>
        {video.caption ? <figcaption className={styles.caption}>{video.caption}</figcaption> : null}
      </figure>
    </div>,
    document.body
  )
}
