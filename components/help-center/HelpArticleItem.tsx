import Link from 'next/link'
import styles from './HelpCenter.module.css'

type Props = {
  href: string
  title: string
  shortDescription?: string | null
  /** Arama sonuçlarında sorunun konusu. */
  topic?: string | null
  /** Konu başlığının altında h3, konu sayfasında h2. */
  headingLevel?: 'h2' | 'h3'
}

/** Soru ızgarasının bir hücresi: soru, cevabın ilk satırları, altta ince çizgi. */
export default function HelpArticleItem({ href, title, shortDescription, topic, headingLevel: Heading = 'h3' }: Props) {
  return (
    <li className={styles.item}>
      {topic ? <span className={styles.itemTopic}>{topic}</span> : null}
      <Heading className={styles.itemTitle}>
        {/* Bağlantı hücrenin tamamını kaplar (::after). */}
        <Link href={href}>{title}</Link>
      </Heading>
      {shortDescription ? <p className={styles.itemText}>{shortDescription}</p> : null}
    </li>
  )
}
