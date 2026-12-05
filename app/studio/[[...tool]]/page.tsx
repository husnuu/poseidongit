import type { Metadata } from 'next'
import StudioRoot from './StudioRoot'

/**
 * Sanity Studio, sitenin içinde: /studio
 * Giriş Sanity hesabıyla yapılır (yalnızca projeye üye olanlar düzenleyebilir).
 * Canlı alan adının Sanity CORS listesinde "Allow credentials" ile ekli olması gerekir
 * (docs/SANITY_STUDIO_KURULUM.md).
 */
export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Studio',
  robots: { index: false, follow: false },
  referrer: 'same-origin',
}

export default function StudioPage() {
  return <StudioRoot />
}
