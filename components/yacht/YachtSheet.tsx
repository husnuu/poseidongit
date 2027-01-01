'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import styles from './YachtSheet.module.css'

type YachtSheetProps = {
  title: string
  closeLabel: string
  onClose: () => void
  /** Başlığın altındaki çizgi (kayan içerikte). */
  divider?: boolean
  /** Kapat düğmesinin solundaki küçük bağlantı. */
  headAction?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

/** Yat listesindeki pencerelerin ortak çerçevesi: telefonda alttan açılır, geniş ekranda ortada durur. */
export default function YachtSheet({ title, closeLabel, onClose, divider, headAction, footer, children }: YachtSheetProps) {
  const titleId = useId()
  const sheetRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    sheetRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div className={styles.root}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden />
      <div ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={styles.sheet}>
        <span className={styles.handle} aria-hidden />
        <div className={`${styles.head} ${divider ? styles.headLine : ''}`}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {headAction}
          <button type="button" onClick={onClose} aria-label={closeLabel} className={styles.close}>
            <X size={20} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.foot}>{footer}</div>}
      </div>
    </div>
  )
}
