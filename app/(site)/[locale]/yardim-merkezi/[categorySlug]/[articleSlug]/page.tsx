import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { PortableText } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/react'
import Breadcrumb from '@/components/common/Breadcrumb'
import { HelpIcon } from '@/components/help-center/helpIcons'
import { helpArticlePortableComponents } from '@/components/help-center/helpPortableText'
import HelpSupportCTA from '@/components/help-center/HelpSupportCTA'
import JsonLd from '@/components/seo/JsonLd'
import { client } from '@/lib/sanity'
import { siteSettingsWhatsappQuery } from '@/lib/queries'
import { buildWhatsAppHref } from '@/lib/buildWhatsAppHref'
import {
  fetchHelpArticleDetail,
  fetchHelpArticleStaticParams,
} from '@/lib/sanity/fetchers/helpCenter'
import type { HelpArticleDetail } from '@/lib/sanity/types/helpCenter'
import { absoluteUrl, buildBreadcrumbSchema, buildFAQSchema, getSiteName, portableTextToPlainText } from '@/lib/seo'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getHelpCenterUiStrings } from '@/lib/i18n/strings/helpCenter'

export const revalidate = 300

export async function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') {
    return []
  }
  return fetchHelpArticleStaticParams()
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; categorySlug: string; articleSlug: string }>
}): Promise<Metadata> {
  const { categorySlug, articleSlug, locale: loc } = await params
  if (!isSiteLocale(loc)) return { title: getHelpCenterUiStrings('tr').metaArticleNotFoundTitle }
  const locale = loc as SiteLocale
  const ui = getHelpCenterUiStrings(locale)
  const article = await fetchHelpArticleDetail(categorySlug, articleSlug, locale)
  if (!article) return { title: ui.metaArticleNotFoundTitle }
  const title = article.seoTitle?.trim() || article.title?.trim() || ui.articleFallbackTitle
  const description = (
    article.seoDescription?.trim() ||
    article.shortDescription?.trim() ||
    article.title?.trim() ||
    ''
  ).slice(0, 160)
  return buildPageMetadata({
    locale,
    path: `/yardim-merkezi/${categorySlug}/${articleSlug}`,
    title,
    description,
    type: 'article',
    ogKicker: ui.breadcrumbHelp,
  })
}

function buildRelatedList(article: HelpArticleDetail, categorySlug: string, articleSlug: string) {
  const raw = article.relatedArticles ?? []
  return raw.filter(
    (r) =>
      r.isPublished &&
      r.slug &&
      r.categorySlug &&
      r._id !== article._id &&
      !(r.categorySlug === categorySlug && r.slug === articleSlug)
  )
}

export default async function HelpArticlePage({
  params,
}: {
  params: Promise<{ locale: string; categorySlug: string; articleSlug: string }>
}) {
  const { categorySlug, articleSlug, locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getHelpCenterUiStrings(locale)
  const contactHref = withLocalePath(locale, '/iletisim')

  const [article, whatsRow] = await Promise.all([
    fetchHelpArticleDetail(categorySlug, articleSlug, locale),
    client.fetch<{ whatsapp?: string | null } | null>(siteSettingsWhatsappQuery),
  ])
  if (!article) notFound()

  const whatsappHref = buildWhatsAppHref(whatsRow?.whatsapp ?? null)
  const related = buildRelatedList(article, categorySlug, articleSlug)
  const body = (article.body ?? []) as PortableTextBlock[]

  const path = withLocalePath(locale, `/yardim-merkezi/${categorySlug}/${articleSlug}`)
  const url = absoluteUrl(path)
  const homeUrl = absoluteUrl(withLocalePath(locale, '/'))
  const helpHomeUrl = absoluteUrl(withLocalePath(locale, '/yardim-merkezi'))
  const categoryPath = withLocalePath(locale, `/yardim-merkezi/kategori/${categorySlug}`)
  const categoryUrl = absoluteUrl(categoryPath)

  const breadcrumbItems = [
    { name: ui.breadcrumbHome, url: homeUrl },
    { name: ui.breadcrumbHelp, url: helpHomeUrl },
    {
      name: article.category?.title ?? ui.breadcrumbCategoryFallback,
      url: categoryUrl,
    },
    { name: article.title ?? ui.breadcrumbArticleFallback, url },
  ]

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.shortDescription ?? undefined,
    url,
    dateModified: article._updatedAt ?? undefined,
    publisher: {
      '@type': 'Organization',
      name: getSiteName() || undefined,
      url: homeUrl,
    },
  }

  // Yardım merkezi makaleleri aslında soru-cevap formatında (başlık = soru,
  // gövde = cevap) — sayfada tam olarak görünen bu içerikten FAQPage şeması
  // üretiyoruz (Google FAQ zengin sonucu için). Kategori listeleme
  // sayfasına EKLEMEDİK: orada yalnızca kısaltılmış özet görünüyor, tam
  // cevap değil — structured data görünen içerikle eşleşmeli.
  const answerText = portableTextToPlainText(body)
  const faqSchema =
    article.title && answerText ? buildFAQSchema([{ question: article.title, answer: answerText }]) : null

  return (
    <div className="min-h-screen bg-white">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbItems)} />
      <JsonLd data={articleLd} />
      {faqSchema && <JsonLd data={faqSchema} />}

      <div className="mx-auto max-w-[820px] px-4 pb-16 pt-8 sm:pt-10 md:pb-24">
        <Breadcrumb
          className="mb-8"
          items={[
            { label: ui.breadcrumbHome, href: withLocalePath(locale, '/') },
            { label: ui.breadcrumbHelp, href: withLocalePath(locale, '/yardim-merkezi') },
            {
              label: article.category?.title ?? ui.breadcrumbCategoryFallback,
              href: categoryPath,
            },
            { label: article.title ?? ui.breadcrumbArticleFallback },
          ]}
        />

        <article>
          <header className="border-b border-[#dfe3e8] pb-8">
            <Link
              href={categoryPath}
              className="group inline-flex items-center gap-2.5 text-[15px] font-bold text-[var(--primary,#2168b8)]"
            >
              <HelpIcon topic={categorySlug} className="h-[22px] w-[22px] text-[#52565c]" />
              <span className="group-hover:underline">{article.category?.title ?? ui.breadcrumbCategoryFallback}</span>
            </Link>
            <h1
              className="mb-0 mt-4 text-balance text-[length:var(--fs-page-title)] font-black leading-[1.2] text-[var(--primary,#2168b8)]"
              style={{ fontFamily: 'var(--font-family-title, var(--font-family))' }}
            >
              {article.title}
            </h1>
            {/* Özet gövdenin ilk cümlesidir; gövde varken iki kez yazılmasın. */}
            {body.length === 0 && article.shortDescription ? (
              <p className="mb-0 mt-3 text-[16px] leading-relaxed text-[var(--text-color,#58595b)]">
                {article.shortDescription}
              </p>
            ) : null}
          </header>

          {body.length > 0 ? (
            <div className="prose-help max-w-none pt-8">
              <PortableText value={body} components={helpArticlePortableComponents} />
            </div>
          ) : (
            <p className="pt-8 text-[var(--muted,#81848b)]">{ui.articleBodyEmpty}</p>
          )}
        </article>

        {related.length > 0 ? (
          <section className="mt-14" aria-labelledby="related-help">
            <h2 id="related-help" className="tourSectionHeading">
              {ui.relatedArticlesHeading.toLocaleUpperCase(locale === 'tr' ? 'tr-TR' : locale)}
            </h2>
            <ul className="m-0 list-none border-t border-[#dfe3e8] p-0">
              {related.map((r) =>
                r.slug && r.categorySlug ? (
                  <li key={r._id} className="border-b border-[#dfe3e8]">
                    <Link
                      href={withLocalePath(locale, `/yardim-merkezi/${r.categorySlug}/${r.slug}`)}
                      className="group flex items-center justify-between gap-4 py-5 text-[16px] font-medium text-[#58595b] transition-colors hover:text-[var(--primary,#2168b8)]"
                    >
                      <span>{r.title}</span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[var(--primary,#2168b8)]" strokeWidth={2.2} aria-hidden />
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          </section>
        ) : null}

        <HelpSupportCTA
          whatsappHref={whatsappHref}
          className="mt-14 sm:mt-16"
          heading={ui.supportHeading}
          description={ui.supportBody}
          whatsappCta={ui.supportWhatsappCta}
          whatsappUnavailable={ui.supportWhatsappMissing}
          contactLabel={ui.supportContactCta}
          contactHref={contactHref}
        />
      </div>
    </div>
  )
}
