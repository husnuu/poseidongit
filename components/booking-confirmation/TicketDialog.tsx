'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import styles from './Ticket.module.css'

/** Bilet ekranlarının açılır penceresi: Esc ve dışına tıklama kapatır, arkadaki sayfa kaymaz. */
export default function TicketDialog({
  title,
  closeLabel,
  onClose,
  children,
}: {
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
}) {
  const close = useRef(onClose)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    button.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [])

  return createPortal(
    // Pencere <body>'ye eklenir; sitenin yazı tipi .siteFontScope ile gelir.
    <div className={`siteFontScope ${styles.overlay}`} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHead}>
          <h2 className={styles.modalTitle}>{title}</h2>
          <button ref={button} type="button" onClick={onClose} aria-label={closeLabel} className={styles.iconButton}>
            <X size={22} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}
