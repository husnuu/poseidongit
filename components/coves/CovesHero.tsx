interface CovesHeroProps {
  title: string
  description?: string | null
  /** Dile duyarlı büyük harf (Türkçe "i" → "İ"). */
  numberLocale?: string
}

/** Tipografi globals.css'teki .pageSectionHeading / .pageSectionLead
    tek kaynağından geliyor — hakkımızda ve diğer sayfalarla aynı. */
export default function CovesHero({ title, description, numberLocale = 'tr-TR' }: CovesHeroProps) {
  const titleUpper = (title || '').trim().toLocaleUpperCase(numberLocale)

  return (
    <header className="mb-9 text-center md:mb-12">
      {titleUpper && <h1 className="pageSectionHeading">{titleUpper}</h1>}
      {description?.trim() && <p className="pageSectionLead mx-auto max-w-[62ch]">{description}</p>}
    </header>
  )
}
