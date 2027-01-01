import ScrollReveal from '@/components/ui/ScrollReveal'
import CoveCard from './CoveCard'

export interface CoveGridItem {
  id: string
  title: string
  description: string | null
  imageUrl: string | null
  alt?: string | null
  locationTag?: string | null
  /** Koyun detay sayfası (dile göre yerelleştirilmiş). */
  href: string
  ariaLabel: string
}

interface CovesGridProps {
  items: CoveGridItem[]
  noImageLabel: string
  detailHint: string
}

export default function CovesGrid({ items, noImageLabel, detailHint }: CovesGridProps) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-y-8 md:gap-x-8 lg:grid-cols-3 lg:gap-y-12">
      {items.map((cove, i) => (
        <ScrollReveal key={cove.id} delayMs={(i % 3) * 80}>
          <CoveCard
            title={cove.title}
            description={cove.description}
            imageUrl={cove.imageUrl}
            alt={cove.alt}
            locationTag={cove.locationTag}
            noImageLabel={noImageLabel}
            detailHint={detailHint}
            href={cove.href}
            ariaLabel={cove.ariaLabel}
          />
        </ScrollReveal>
      ))}
    </div>
  )
}
