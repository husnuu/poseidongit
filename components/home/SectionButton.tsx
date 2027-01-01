import type { ReactNode } from 'react'
import Link from 'next/link'

const CLASS =
  'inline-flex h-11 w-auto min-w-[180px] items-center justify-center whitespace-nowrap rounded-lg border-2 border-[var(--primary,#2168b8)] bg-white px-6 text-[14px] font-extrabold uppercase tracking-wide text-[var(--primary,#2168b8)] no-underline transition duration-200 hover:scale-105 hover:bg-[#f2f7fc] sm:h-12 sm:px-8 sm:text-[15px]'

/** Ana sayfa bölümlerinin altındaki düğme ("Tüm turları görüntüle" ve benzerleri) — hepsi aynı görünür. */
export default function SectionButton({ href, children }: { href: string; children: ReactNode }) {
  if (/^https?:/.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={CLASS}>
        {children}
      </a>
    )
  }
  return (
    <Link href={href} className={CLASS}>
      {children}
    </Link>
  )
}
