import Link from 'next/link'
import { MessageCircleQuestion } from 'lucide-react'
import WhatsappGlyph from '@/components/ui/WhatsappGlyph'
import faqStyles from '@/components/FAQAccordion.module.css'
import styles from './HelpCenter.module.css'

type Props = {
  whatsappHref?: string | null
  className?: string
  heading: string
  description: string
  whatsappCta: string
  whatsappUnavailable: string
  contactLabel: string
  contactHref: string
  /** Geniş sütunlarda metin solda, butonlar sağda (yatay bant). */
  layout?: 'row' | 'stack'
}

export default function HelpSupportCTA({
  whatsappHref,
  className = '',
  heading,
  description,
  whatsappCta,
  whatsappUnavailable,
  contactLabel,
  contactHref,
  layout = 'stack',
}: Props) {
  return (
    <aside
      className={className}
      aria-labelledby="help-support-cta-heading"
    >
      <div className={`${faqStyles.tour} ${styles.support} ${layout === 'row' ? styles.supportRow : ''}`}>
        <div className={styles.supportText}>
          <MessageCircleQuestion className={styles.supportIcon} strokeWidth={1.75} aria-hidden />
          <div className="min-w-0">
            <h2 id="help-support-cta-heading" className={styles.supportTitle}>
              {heading}
            </h2>
            <p className={styles.supportBody}>{description}</p>
            {!whatsappHref ? <p className={styles.supportBody}>{whatsappUnavailable}</p> : null}
          </div>
        </div>
        <div className={styles.supportActions}>
          <Link href={contactHref} className={faqStyles.contactBtn}>
            <span>{contactLabel}</span>
          </Link>
          {whatsappHref ? (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={faqStyles.whatsappBtn}>
              <WhatsappGlyph size={16} />
              <span>{whatsappCta}</span>
            </a>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
