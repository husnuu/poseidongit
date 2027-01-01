'use client'

import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import styles from './TabBar.module.css'

type TabBarProps = {
  label: string
  /** id: sekmenin `sekme-…`, içeriğinin `panel-…` kimliği. */
  tabs: { id: string; content: ReactNode }[]
  active: number
  onSelect: (index: number) => void
  /** Yazı yerine büyük rakam (yıllar) gösteren sekmeler. */
  large?: boolean
}

/** Altı çizgili sekme satırı (yardım merkezi konuları, hakkımızda filosu). Dar ekranda yana kayar. */
export default function TabBar({ label, tabs, active, onSelect, large = false }: TabBarProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const select = (index: number) => {
    onSelect(index)
    const tab = refs.current[index]
    const bar = tab?.parentElement
    if (tab && bar) bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1
    const next = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    select(next)
    refs.current[next]?.focus({ preventScroll: true })
  }

  return (
    <div role="tablist" aria-label={label} className={`${styles.tabs} ${large ? styles.large : ''}`} onKeyDown={onKeyDown}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="button"
          role="tab"
          id={`sekme-${t.id}`}
          aria-selected={i === active}
          aria-controls={`panel-${t.id}`}
          tabIndex={i === active ? 0 : -1}
          onClick={() => select(i)}
          className={styles.tab}
        >
          {t.content}
        </button>
      ))}
    </div>
  )
}
