'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import styles from './FilterBar.module.css'

/** Liste sayfalarının üstündeki düğme sırası: telefonda tek satır, sığmazsa yana kayar. */
export function FilterBar({ label, children }: { label: string; children: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ left: false, right: false })

  useEffect(() => {
    const el = rowRef.current
    if (!el) return
    const update = () =>
      setMore({ left: el.scrollLeft > 4, right: el.scrollLeft < el.scrollWidth - el.clientWidth - 4 })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [children])

  return (
    <div className={`${styles.wrap} ${more.left ? styles.moreLeft : ''} ${more.right ? styles.moreRight : ''}`}>
      <div ref={rowRef} role="group" aria-label={label} className={styles.row}>
        {children}
      </div>
    </div>
  )
}

type FilterButtonProps = {
  active: boolean
  onClick: () => void
  /** Pencere açan düğmeler (Filtreler, Sırala). */
  opensDialog?: boolean
  children: ReactNode
}

export function FilterButton({ active, onClick, opensDialog, children }: FilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={opensDialog ? undefined : active}
      aria-haspopup={opensDialog ? 'dialog' : undefined}
      className={`${styles.button} ${active ? styles.active : ''}`}
    >
      {children}
    </button>
  )
}

export function FilterBadge({ children }: { children: ReactNode }) {
  return <span className={styles.badge}>{children}</span>
}

export function ResultCount({ children }: { children: ReactNode }) {
  return (
    <p className={styles.count} aria-live="polite">
      {children}
    </p>
  )
}
