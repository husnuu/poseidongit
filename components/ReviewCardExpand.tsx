'use client'

import styles from './ReviewsSection.module.css'

interface ReviewCardExpandProps {
  text: string
  maxChars?: number
  readMoreLabel?: string
  onReadMore: () => void
}

export default function ReviewCardExpand({
  text,
  maxChars = 180,
  readMoreLabel = 'Devamını oku',
  onReadMore,
}: ReviewCardExpandProps) {
  // Array.from iterates over Unicode code points (not UTF-16 units),
  // preventing surrogate pairs (e.g. emoji) from being split in half.
  const chars = Array.from(text)
  const isLong = chars.length > maxChars
  // Son kelime yarıda kalmasın diye boşluktan kesilir.
  const displayText = isLong ? chars.slice(0, maxChars).join('').replace(/\s+\S*$/, '').replace(/[\s,.;:!–-]+$/, '') + '…' : text

  return (
    <p className={styles.cardDesc}>
      {displayText}
      {isLong && (
        <button type="button" className={styles.readMore} onClick={onReadMore}>
          <span className="more-link-label">{readMoreLabel}</span>
        </button>
      )}
    </p>
  )
}
