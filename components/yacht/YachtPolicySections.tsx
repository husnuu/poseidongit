import { FileCheck2, MapPin, PawPrint, ReceiptText, ScrollText, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { PortableText, type PortableTextComponents } from '@portabletext/react'
import type { PortableTextBlock, PortableTextSpan } from '@portabletext/types'
import type { YachtRentalDocument } from '@/lib/yachtTypes'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import styles from './YachtPolicySections.module.css'

/**
 * Politika metinleri Sanity'de gerçek madde listesi olarak değil, paragrafın
 * başına elle "• " yazılarak girilmiş — bu yüzden varsayılan render'da asılı
 * girinti (hanging indent) olmadan, ikinci satır madde işaretinin hizasına
 * geri dönüyordu. Burada bu paragrafları tespit edip düzgün bir madde satırına
 * (renkli nokta + girintili metin) çeviriyoruz — Sanity içeriğine dokunmadan.
 */
function getPlainText(block: PortableTextBlock): string {
  return (block.children ?? [])
    .map((c) => (typeof (c as { text?: unknown }).text === 'string' ? (c as { text: string }).text : ''))
    .join('')
}

/** PortableText'in kendi <p> sarmalayıcısını iptal eder — <p> sarmalamayı biz yapıyoruz. */
const inlineBlockComponents: PortableTextComponents = {
  block: {
    normal: ({ children }) => <>{children}</>,
  },
}

function RichPolicyText({ blocks }: { blocks: PortableTextBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        const raw = getPlainText(block)
        const bulletMatch = /^[•\-]\s+/.exec(raw)
        if (!bulletMatch) {
          return (
            <p key={i}>
              <PortableText value={[block]} components={inlineBlockComponents} />
            </p>
          )
        }
        const strippedLen = bulletMatch[0].length
        const children = [...(block.children ?? [])]
        const first = children[0] as PortableTextSpan | undefined
        if (first && typeof first.text === 'string') {
          children[0] = { ...first, text: first.text.slice(strippedLen) } satisfies PortableTextSpan
        }
        const strippedBlock = { ...block, children } as PortableTextBlock
        return (
          <p key={i} className={styles.bulletParagraph}>
            <span className={styles.bulletDot} aria-hidden />
            <span>
              <PortableText value={[strippedBlock]} components={inlineBlockComponents} />
            </span>
          </p>
        )
      })}
    </>
  )
}

/** Başlıktaki "Kalkış Noktası" satırı bu satıra iner. */
export const YACHT_MARINA_ANCHOR = 'marina-info'

/** "Kiralama öncesi bilgiler": tur sayfasındaki "Tur öncesi bilgiler" (TourPreInfo) ile aynı düzen. */
export default function YachtPolicySections({
  yacht,
  locale = 'tr',
}: {
  yacht: YachtRentalDocument
  locale?: SiteLocale
}) {
  const ui = getYachtUi(locale)
  const cancel = yacht.cancellationPaymentPolicies
  const cancelUrl = yacht.cancellationCheckPriceUrl?.trim()
  const licence = yacht.sailingLicenceRequired?.trim()
  const pets = yacht.petsPolicy?.trim()
  const methods = yacht.paymentMethodsAccepted?.filter((m) => m?.trim()) ?? []
  const marina = yacht.marinaInformation
  const terms = yacht.termsAndNotes?.trim()

  const rows: { key: string; icon: LucideIcon; title: string; body: ReactNode; id?: string }[] = []

  if (marina?.length) {
    rows.push({
      key: 'marina',
      id: YACHT_MARINA_ANCHOR,
      icon: MapPin,
      title: ui.policyMarinaTitle,
      body: <RichPolicyText blocks={marina} />,
    })
  }
  if (cancel?.length) {
    rows.push({
      key: 'cancel',
      icon: ReceiptText,
      title: ui.policyCancelTitle,
      body: (
        <>
          <RichPolicyText blocks={cancel} />
          {cancelUrl ? (
            <p>
              <a href={cancelUrl} className={styles.inlineLink} target="_blank" rel="noopener noreferrer">
                {yacht.cancellationCheckPriceLabel?.trim() || ui.policyCancelCheckPriceDefault}
              </a>
            </p>
          ) : null}
        </>
      ),
    })
  }
  if (methods.length > 0) {
    rows.push({
      key: 'pay',
      icon: Wallet,
      title: ui.policyPaymentMethodsTitle,
      body: methods.map((m) => <p key={m}>{m}</p>),
    })
  }
  if (licence) rows.push({ key: 'licence', icon: FileCheck2, title: ui.policyLicenceTitle, body: <p>{licence}</p> })
  if (pets) rows.push({ key: 'pets', icon: PawPrint, title: ui.policyPetsTitle, body: <p>{pets}</p> })
  if (terms) {
    rows.push({
      key: 'terms',
      icon: ScrollText,
      title: ui.termsNotesHeading,
      body: <p className={styles.preserveLines}>{terms}</p>,
    })
  }

  if (rows.length === 0) return null

  return (
    <section aria-labelledby="yacht-pre-info-heading">
      <h2 id="yacht-pre-info-heading" className="tourSectionHeading">
        {ui.preInfoHeading}
      </h2>
      <ul className={styles.rows}>
        {rows.map(({ key, id, icon: Icon, title, body }) => (
          <li key={key} id={id} className={styles.row}>
            <Icon className={styles.rowIcon} strokeWidth={1.75} aria-hidden />
            <div className={styles.rowText}>
              <h3 className={styles.rowTitle}>{title}</h3>
              <div className={styles.rowBody}>{body}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
