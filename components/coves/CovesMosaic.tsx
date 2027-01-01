import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import CoverImage from '@/components/ui/CoverImage'
import ScrollReveal from '@/components/ui/ScrollReveal'
import type { CoveGridItem } from './CovesGrid'

/** Masaüstünde satırlar sırayla geniş–dar, dar–geniş dizilir; tek kalan son koy tüm satırı kaplar. */
function desktopSpan(index: number, total: number): string {
  if (index === total - 1 && total % 2 === 1) return 'lg:col-span-12'
  return index % 4 === 0 || index % 4 === 3 ? 'lg:col-span-7' : 'lg:col-span-5'
}

/** Koylar sayfası: büyük fotoğraflar, ad fotoğrafın üzerinde, kısa açıklama altında. */
export default function CovesMosaic({
  items,
  noImageLabel,
  detailHint,
}: {
  items: CoveGridItem[]
  noImageLabel: string
  detailHint: string
}) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-y-10">
      {items.map((cove, i) => (
        <ScrollReveal key={cove.id} delayMs={(i % 2) * 80} className={desktopSpan(i, items.length)}>
          <Link href={cove.href} aria-label={cove.ariaLabel} className="group block no-underline">
            <div className="relative h-[260px] overflow-hidden rounded-2xl bg-[#e8edf3] sm:h-[300px] lg:h-[360px]">
              {cove.imageUrl ? (
                <CoverImage
                  src={cove.imageUrl}
                  alt={cove.alt || cove.title}
                  priority={i < 2}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 690px"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">{noImageLabel}</span>
              )}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[130px] bg-gradient-to-t from-[#06182c]/85 to-transparent"
                aria-hidden
              />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white lg:px-6">
                <h3 className="m-0 text-[21px] font-extrabold leading-tight lg:text-[24px]">
                  {cove.title}
                </h3>
                <span className="inline-flex shrink-0 items-center gap-1 pb-0.5 text-[15px] font-bold" aria-hidden>
                  {detailHint}
                  <ChevronRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-1" strokeWidth={2.2} />
                </span>
              </div>
            </div>
            {cove.description?.trim() ? (
              <p className="mb-0 mt-3.5 line-clamp-2 max-w-[68ch] text-[15px] leading-relaxed text-[var(--text-color,#58595b)]">
                {cove.description}
              </p>
            ) : null}
          </Link>
        </ScrollReveal>
      ))}
    </div>
  )
}
