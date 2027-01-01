'use client'

import { Children, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'

type CardCarouselSectionProps = {
  headingId: string
  heading: string
  prevLabel: string
  nextLabel: string
  /** Alttaki çerçeveli mavi düğme; verilmezse gösterilmez. */
  viewAll?: { href: string; label: string }
  /** Ana sayfa bölümleriyle aynı büyük başlık (iletişim sayfası). */
  largeHeading?: boolean
  /** Her çocuk bir kart. */
  children: ReactNode
}

/** Tur ve yat detayının altındaki kart bölümleri: başlık solda, siyah; kartlar tek sıra,
    yana kaydırmalı (masaüstünde oklar, mobilde nokta göstergesi). */
export default function CardCarouselSection({
  headingId,
  heading,
  prevLabel,
  nextLabel,
  viewAll,
  largeHeading = false,
  children,
}: CardCarouselSectionProps) {
  const slides = Children.toArray(children)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [atEnd, setAtEnd] = useState(false)

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el || slides.length <= 1) return
    const maxScroll = el.scrollWidth - el.clientWidth
    if (maxScroll <= 0) return
    setAtEnd(el.scrollLeft >= maxScroll - 4)
    const ratio = el.scrollLeft / maxScroll
    const idx = Math.round(ratio * (slides.length - 1))
    setActiveIndex(Math.max(0, Math.min(slides.length - 1, idx)))
  }

  const scrollByCard = (dir: 1 | -1) => {
    const el = scrollRef.current
    const [first, second] = Array.from(el?.children ?? []) as HTMLElement[]
    if (!el || !first) return
    el.scrollBy({ left: dir * (second ? second.offsetLeft - first.offsetLeft : first.offsetWidth), behavior: 'smooth' })
  }

  if (!slides.length) return null

  const arrowClass =
    'absolute top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-100 bg-white text-[#131719] shadow-lg transition duration-200 hover:text-[var(--primary,#2168b8)]'

  return (
    <section
      /* Yatay iç boşluk yok: bölüm zaten tur sayfasının kabının (px-4,
         max-w-[1360px]) içinde. Önceki px-4/6/10 başlığı ve kartları diğer
         bölümlerden 16–40px içeri itiyordu. */
      /* Zemin rengi yok: sayfa zaten beyaz. bg-white, scroll-reveal katmanı
         yüzünden hemen üstteki kartların (yorumlar, rezervasyon kartı) alt
         kenar pikselini örtüyordu. */
      className={`pt-8 md:pt-10 ${viewAll ? 'pb-12 md:pb-16' : 'pb-2 md:pb-4'}`}
      aria-labelledby={headingId}
    >
      <h2
        id={headingId}
        className="tourSectionHeading"
        style={largeHeading ? { fontSize: 'var(--fs-section-title)' } : undefined}
      >
        {heading}
      </h2>

      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="mx-[calc(var(--page-gutter,1rem)*-1)] flex snap-x snap-mandatory scroll-px-[var(--page-gutter,1rem)] gap-[16px] overflow-x-auto px-[var(--page-gutter,1rem)] pb-4 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:gap-7 md:px-0 lg:gap-9 [&::-webkit-scrollbar]:hidden"
        >
          {/* relative: kartlardaki gizli (sr-only) metinler kaydırma alanının dışına taşıp sayfayı genişletmesin. */}
          {slides.map((slide, i) => (
            <div key={i} data-card-slide className="relative w-[var(--slide-width,76.5vw)] flex-shrink-0 snap-center md:w-[45%] md:snap-start lg:w-[30%]">
              {slide}
            </div>
          ))}
        </div>
        {slides.length > 3 && (
          <>
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label={prevLabel}
              className={`${arrowClass} -left-4 ${activeIndex > 0 ? 'md:flex' : ''}`}
            >
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label={nextLabel}
              className={`${arrowClass} -right-4 ${atEnd ? '' : 'md:flex'}`}
            >
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </>
        )}
      </div>

      {slides.length > 1 && (
        <div className="mt-[7px] flex justify-center gap-[16px] md:hidden" aria-hidden>
          {slides.map((_, i) => (
            <span
              key={i}
              className={`h-[8px] rounded-full transition-all duration-200 ${
                i === activeIndex ? 'w-[20px] bg-[#181919]' : 'w-[8px] bg-[#b2bbb9]'
              }`}
            />
          ))}
        </div>
      )}

      {viewAll ? (
        <div className="mt-8 flex justify-center md:mt-10">
          <Link
            href={viewAll.href}
            className="inline-flex h-12 items-center justify-center rounded-lg border-2 border-[var(--primary,#2168b8)] px-7 text-[15px] font-extrabold uppercase text-[var(--primary,#2168b8)] no-underline transition-colors duration-200 hover:bg-[var(--primary,#2168b8)] hover:text-white sm:h-[54px] sm:px-8 sm:text-base"
          >
            {viewAll.label}
          </Link>
        </div>
      ) : null}
    </section>
  )
}
