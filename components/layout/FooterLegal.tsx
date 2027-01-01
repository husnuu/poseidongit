import { Lock } from 'lucide-react'

export type FooterLegalData = {
  copyrightText?: string | null
  companyLine1?: string | null
  companyLine2?: string | null
  secure3dLabel?: string | null
  /** ETBİS doğrulama adresi ve karekodu: rozet bu bantta değil, Footer'daki "Yetkili Üyeliklerimiz" bölümünde gösterilir. */
  etbisUrl?: string | null
  etbisQr?: { _ref?: string } | null
  etbisLabel?: string | null
} | null

/** Kart logoları: public/images/cards/<dosya>.svg, hepsi 32×22. */
const CARDS = [
  ['visa', 'Visa'],
  ['mastercard', 'Mastercard'],
  ['amex', 'American Express'],
  ['discover', 'Discover'],
  ['maestro', 'Maestro'],
  ['jcb', 'JCB'],
  ['unionpay', 'UnionPay'],
  ['troy', 'Troy'],
] as const

type FooterLegalProps = {
  data: FooterLegalData
  inline?: boolean
  /** Bölge etiketi (erişilebilirlik); dil ile uyumlu metin geçin */
  regionAriaLabel?: string
}

export default function FooterLegal({ data, inline, regionAriaLabel = 'Legal and payment information' }: FooterLegalProps) {
  if (!data) return null

  const hasText =
    data.copyrightText || data.companyLine1 || data.companyLine2
  const hasSecureLabel = data.secure3dLabel

  if (!hasText && !hasSecureLabel) return null

  const textItems = [data.copyrightText, data.companyLine1, data.companyLine2].filter(
    (t): t is string => Boolean(t?.trim()),
  )

  const content = (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
      {hasText && (
        // Satırlar yan yana akar, araya nokta girer. Her satırın başındaki nokta
        // dış kutunun dışında kalıp kırpılır; alt satıra kayan öğe noktayla başlamaz.
        <div className="min-w-0 overflow-hidden">
          <p className="-ml-6 flex flex-wrap gap-y-1 text-sm font-medium leading-6 text-white">
            {textItems.map((text, index) => (
              <span
                key={index}
                className={`relative pl-6 before:absolute before:left-2.5 before:top-2.5 before:h-1 before:w-1 before:rounded-full before:bg-white/50 ${index === 0 && data.copyrightText ? 'font-semibold' : ''}`}
              >
                {text}
              </span>
            ))}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:shrink-0 lg:justify-end">
        {hasSecureLabel && (
          <p className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-white">
            <Lock className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
            {data.secure3dLabel}
          </p>
        )}

        <ul className="m-0 flex list-none flex-wrap gap-[8px] p-0">
          {CARDS.map(([file, name]) => (
            <li key={file} className="h-[22px] w-[32px] overflow-hidden rounded-[4px] border border-[#dcdfe4] bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- küçük SVG, görsel işlemeye gerek yok */}
              <img src={`/images/cards/${file}.svg`} alt={name} width={32} height={22} loading="lazy" className="h-full w-full object-cover" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )

  if (inline) {
    return (
      <div className="min-w-0 flex-1" aria-label={regionAriaLabel}>
        {content}
      </div>
    )
  }

  return (
    <section
      className="border-t border-[#20293a] bg-[#101729] py-10 md:py-12"
      aria-label={regionAriaLabel}
    >
      <div className="mx-auto max-w-6xl px-6">{content}</div>
    </section>
  )
}
