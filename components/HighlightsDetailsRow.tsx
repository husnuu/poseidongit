import type { TourPageUi } from '@/lib/i18n/tourPageUi'
import styles from './HighlightsDetailsRow.module.css'

interface Highlight {
  icon?: string
  title: string
  description?: string
}

interface HighlightsDetailsRowProps {
  highlights?: Highlight[]
  tourDetails?: unknown
  quickFacts?: unknown
  tourUi: TourPageUi
}

export default function HighlightsDetailsRow({
  highlights,
  tourUi,
}: HighlightsDetailsRowProps) {
  const hasHighlights = highlights && highlights.length > 0
  if (!hasHighlights) return null

  return (
    <div className={styles.wrapper}>
      <h2 className="tourSectionHeading">{tourUi.highlightsTitle}</h2>
      <ul className={styles.grid}>
        {highlights.map((highlight, index) => {
          const title = highlight.title?.trim()
          const description = highlight.description?.trim()
          return (
            <li key={index} className={styles.item}>
              {title && <span className={styles.title}>{title}</span>}
              {title && description ? ': ' : null}
              {description}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
