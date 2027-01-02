import { ChevronRight } from 'lucide-react'
import styles from './TourHeader.module.css'

/** Başlık altındaki tıklanabilir bilgi. Ok son kelimeye bağlıdır; tek başına alt satıra düşmez. */
export default function FactLink({ href, text }: { href: string; text: string }) {
  const words = text.trim().split(/\s+/)
  const last = words.pop()
  return (
    <a href={href} className={styles.factLink}>
      {words.join(' ')}{' '}
      <span className={styles.factLinkEnd}>
        {last}
        <ChevronRight className={styles.factChevron} strokeWidth={2} aria-hidden />
      </span>
    </a>
  )
}
