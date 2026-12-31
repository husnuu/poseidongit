import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

type Props = {
  href: string
  title: string
  shortDescription?: string | null
}

export default function HelpArticleItem({ href, title, shortDescription }: Props) {
  return (
    <li className="border-b border-[#dfe3e8]">
      <Link href={href} className="group flex w-full items-center gap-5 py-5">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold leading-snug text-[#4b4f55] transition-colors group-hover:text-[var(--primary,#2168b8)]">
            {title}
          </span>
          {shortDescription ? (
            <span className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-[var(--text-color,#58595b)]">
              {shortDescription}
            </span>
          ) : null}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[var(--primary,#2168b8)]" strokeWidth={2.2} aria-hidden />
      </Link>
    </li>
  )
}
