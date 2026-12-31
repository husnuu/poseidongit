import type { PortableTextComponents } from '@portabletext/react'

export const helpArticlePortableComponents: PortableTextComponents = {
  block: {
    h1: ({ children }) => (
      <h2
        className="mb-4 mt-10 text-[length:var(--fs-section-title)] font-extrabold text-[var(--secondary,#131719)] first:mt-0"
        style={{ fontFamily: 'var(--font-family-title, var(--font-family))' }}
      >
        {children}
      </h2>
    ),
    h2: ({ children }) => (
      <h3
        className="mb-3 mt-8 text-[19px] font-bold text-[var(--secondary,#131719)]"
        style={{ fontFamily: 'var(--font-family), sans-serif' }}
      >
        {children}
      </h3>
    ),
    h3: ({ children }) => (
      <h4
        className="mb-2 mt-6 text-lg font-bold text-zinc-900"
        style={{ fontFamily: 'var(--font-family), sans-serif' }}
      >
        {children}
      </h4>
    ),
    normal: ({ children }) => (
      <p
        className="mb-4 text-[16px] leading-[1.75]"
        style={{ fontFamily: 'var(--font-family), sans-serif', color: 'var(--text-color, #58595b)' }}
      >
        {children}
      </p>
    ),
    blockquote: ({ children }) => (
      <blockquote className="mb-5 rounded-r-lg border-l-[3px] border-[#2168b8] bg-[#f5f6f8] py-3 pl-4 pr-3 text-[15px] leading-relaxed text-zinc-700">
        {children}
      </blockquote>
    ),
  },
  list: {
    bullet: ({ children }) => (
      <ul
        className="mb-5 ml-1 list-disc space-y-2.5 pl-5 marker:text-[#2168b8]"
        style={{ fontFamily: 'var(--font-family), sans-serif', color: 'var(--text-color, #58595b)' }}
      >
        {children}
      </ul>
    ),
    number: ({ children }) => (
      <ol
        className="mb-5 ml-1 list-decimal space-y-2.5 pl-5 marker:font-semibold marker:text-[#2168b8]"
        style={{ fontFamily: 'var(--font-family), sans-serif', color: 'var(--text-color, #58595b)' }}
      >
        {children}
      </ol>
    ),
  },
  listItem: {
    bullet: ({ children }) => <li className="text-base leading-relaxed">{children}</li>,
    number: ({ children }) => <li className="text-base leading-relaxed">{children}</li>,
  },
  marks: {
    link: ({ children, value }) => (
      <a
        href={value?.href}
        className="font-bold text-[#2168b8] hover:underline"
        style={{ fontFamily: 'var(--font-family), sans-serif' }}
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    ),
  },
}
