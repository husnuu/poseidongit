import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { PortableText } from '@portabletext/react'
import type { PortableTextBlock } from '@portabletext/react'
import Breadcrumb from '@/components/common/Breadcrumb'
import { HelpIcon } from '@/components/help-center/helpIcons'
import { helpArticlePortableComponents } from '@/components/help-center/helpPortableText'
import styles from '@/components/help-center/HelpCenter.module.css'
import HelpContact from '@/components/help-center/HelpContact'
import JsonLd from '@/components/seo/JsonLd'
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

  const article = await fetchHelpArticleDetail(categorySlug, articleSlug, locale)
  if (!article) notFound()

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

      <div className={styles.page}>
        <div className={styles.article}>
          <div className="min-w-0">
            <Breadcrumb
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
              <header className={styles.articleHead}>
                <Link href={categoryPath} className={styles.articleTopic}>
                  <HelpIcon topic={categorySlug} />
                  <span>{article.category?.title ?? ui.breadcrumbCategoryFallback}</span>
                </Link>
                <h1
                  className="mb-0 mt-4 text-balance text-[length:var(--fs-page-title)] font-black leading-[1.2] text-[var(--primary,#2168b8)]"
                  style={{ fontFamily: 'var(--font-family-title, var(--font-family))' }}
                >
                  {article.title}
                </h1>
              </header>

              {/* Özet gövdenin ilk cümlesidir; gövde varken iki kez yazılmaz. */}
              <div className={styles.articleBody}>
                {body.length > 0 ? (
                  <PortableText value={body} components={helpArticlePortableComponents} />
                ) : (
                  <p className="m-0 text-[16px] leading-[1.75] text-[var(--text-color,#58595b)]">
                    {article.shortDescription || ui.articleBodyEmpty}
                  </p>
                )}
              </div>
            </article>
          </div>

          {related.length > 0 ? (
            <aside className={styles.aside} aria-labelledby="related-help">
              <h2 id="related-help" className={styles.asideTitle}>
                {ui.siblingsHeading}
              </h2>
              <ul className={styles.asideList}>
                {related.map((r) => (
                  <li key={r._id}>
                    <Link href={withLocalePath(locale, `/yardim-merkezi/${r.categorySlug}/${r.slug}`)}>{r.title}</Link>
                  </li>
                ))}
              </ul>
            </aside>
          ) : null}
        </div>

        <HelpContact locale={locale} />
      </div>
    </div>
  )
}
