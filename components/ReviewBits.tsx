import styles from './ReviewsSection.module.css'

/** Yorum bölümlerinin ortak küçük parçaları — iki bölüm de aynı görünsün diye tek yerde. */

const STAR_PATH = 'M12 2.5l2.9 6.14 6.6.63-5 4.53 1.46 6.7L12 17.1l-5.96 3.4 1.46-6.7-5-4.53 6.6-.63L12 2.5z'

export function StarIcon({ size = 12, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#f5a623' : '#d9dee5'} aria-hidden focusable="false">
      <path d={STAR_PATH} />
    </svg>
  )
}

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(value)))
  return (
    <span className={styles.stars} role="img" aria-label={`${filled} / 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <StarIcon key={i} size={size} filled={i < filled} />
      ))}
    </span>
  )
}

/** Ortalama puan: 4,8 gibi değerlerde son yıldız gerçek oranında dolar. */
export function AverageStars({ value, size = 18 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100))
  const row = (filled: boolean) =>
    Array.from({ length: 5 }, (_, i) => <StarIcon key={i} size={size} filled={filled} />)
  return (
    <span className={styles.average} aria-hidden>
      <span className={styles.averageRow}>{row(false)}</span>
      <span className={`${styles.averageRow} ${styles.averageFill}`} style={{ width: `${pct}%` }}>
        {row(true)}
      </span>
    </span>
  )
}

/** Google'ın "G" işareti; yalnızca kaynağı Google olan yorum ve puanlarda gösterilir. */
export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={styles.googleMark} aria-hidden focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** Baş harf dairelerinin açık tonları; isimden seçilir, aynı kişi hep aynı rengi alır. */
const INITIAL_TONES = [
  ['#e4f4dd', '#2f5d1e'],
  ['#f0def6', '#5b2370'],
  ['#f6dfe1', '#73212b'],
  ['#dde9fa', '#1f4678'],
  ['#fbecd0', '#73500f'],
] as const

export function ReviewInitial({ name }: { name: string }) {
  const clean = name.trim()
  const sum = Array.from(clean).reduce((n, ch) => n + (ch.codePointAt(0) ?? 0), 0)
  const [background, color] = INITIAL_TONES[sum % INITIAL_TONES.length]
  return (
    <span className={styles.initial} style={{ background, color }} aria-hidden>
      {(clean || '?').charAt(0).toLocaleUpperCase('tr-TR')}
    </span>
  )
}
