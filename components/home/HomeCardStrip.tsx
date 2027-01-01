'use client'

import { Children, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

type HomeCardStripProps = {
  label: string
  prevLabel: string
  nextLabel: string
  /** Bölüm ekrana girdi mi — kartlar sırayla belirir. */
  visible?: boolean
  /** Üç kart masaüstünde ortalansın mı (başlığı solda olan bölümlerde kapalı). */
  centered?: boolean
  /** Her çocuk bir kart. */
  children: ReactNode
}

const ARROW_CLASS =
  'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#131719] shadow-[0_4px_16px_rgba(19,23,25,0.16)] transition hover:text-[var(--primary,#2168b8)]'

/** Ana sayfadaki kart şeritleri (tur, yat, feribot): yana kayan kartlar, masaüstünde oklar, telefonda noktalar. */
export default function HomeCardStrip({ label, prevLabel, nextLabel, visible = true, centered = true, children }: HomeCardStripProps) {
  const slides = Children.toArray(children)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [atEnd, setAtEnd] = useState(false)

  const slideLeft = (index: number) => {
    const el = scrollRef.current
    const slide = el?.children[index] as HTMLElement | undefined
    return el && slide ? slide.offsetLeft - el.offsetLeft : 0
  }

  const scrollToIndex = (index: number) =>
    scrollRef.current?.scrollTo({ left: slideLeft(index), behavior: 'smooth' })

  const scrollByCard = (dir: 1 | -1) =>
    scrollRef.current?.scrollBy({ left: dir * (slideLeft(1) - slideLeft(0)), behavior: 'smooth' })

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => {
      const distances = Array.from(el.children, (_, i) => Math.abs(slideLeft(i) - el.scrollLeft))
      const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4
      setAtEnd(end)
      setActive(end && el.scrollLeft > 0 ? distances.length - 1 : distances.indexOf(Math.min(...distances)))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [slides.length])

  return (
    <>
      <div className="relative">
        <div
          ref={scrollRef}
          role="region"
          aria-label={label}
          tabIndex={0}
          /* Telefonda kartlar ekran kenarına kadar kayar; masaüstünde sağdaki kart yarım görünür. */
          className={`-mx-4 flex snap-x snap-mandatory scroll-px-[var(--strip-gutter,5vw)] gap-[16px] overflow-x-auto px-[var(--strip-gutter,5vw)] pb-4 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:gap-8 sm:px-0 lg:gap-10 [&::-webkit-scrollbar]:hidden ${
            centered && slides.length === 3 ? 'lg:justify-center' : ''
          }`}
        >
          {slides.map((slide, i) => (
            <div
              key={i}
              data-card-slide
              /* Üç kart masaüstünde ortalı ve tam sığar; fazlasında dördüncüsü yandan görünür. */
              className={`relative w-[76.5vw] shrink-0 snap-start transition-[opacity,transform] duration-500 ease-out sm:w-[332px] ${
                slides.length === 3 ? 'lg:w-[min(356px,calc((100%-80px)/3))]' : 'lg:w-[356px]'
              }`}
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(8px)',
                transitionDelay: visible ? `${Math.min(i, 8) * 60}ms` : '0ms',
              }}
            >
              {slide}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          className={`${ARROW_CLASS} left-0 -translate-x-4 ${active > 0 ? 'md:flex' : ''}`}
          aria-label={prevLabel}
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          className={`${ARROW_CLASS} right-0 translate-x-4 ${atEnd ? '' : 'md:flex'}`}
          aria-label={nextLabel}
        >
          <ChevronRight className="h-6 w-6" strokeWidth={2} aria-hidden />
        </button>
      </div>

      {slides.length > 1 && (
        <div className="mt-[7px] flex items-center justify-center gap-[16px] md:hidden">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-current={i === active}
              aria-label={`${i + 1} / ${slides.length}`}
              onClick={() => scrollToIndex(i)}
              className={`h-[8px] rounded-full transition-all duration-300 ease-out ${
                i === active ? 'w-[20px] bg-[#181919]' : 'w-[8px] bg-[#b2bbb9] hover:bg-[#8f9896]'
              }`}
            />
          ))}
        </div>
      )}
    </>
  )
}
