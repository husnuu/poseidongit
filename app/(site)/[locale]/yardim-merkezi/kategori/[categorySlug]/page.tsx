import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Breadcrumb from '@/components/common/Breadcrumb'
import { HelpIcon } from '@/components/help-center/helpIcons'
import HelpArticleItem from '@/components/help-center/HelpArticleItem'
import styles from '@/components/help-center/HelpCenter.module.css'
import tabStyles from '@/components/ui/TabBar.module.css'
import HelpContact from '@/components/help-center/HelpContact'
import { STATIC_HELP_CATEGORIES } from '@/lib/helpCenter/staticHelpData'
import { fetchHelpCategoriesWithArticles, fetchHelpCategoryPage } from '@/lib/sanity/fetchers/helpCenter'
import { getSiteName, buildItemListSchema } from '@/lib/seo'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import JsonLd from '@/components/seo/JsonLd'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { getHelpCenterUiStrings } from '@/lib/i18n/strings/helpCenter'

export const revalidate = 300

/** Yardım merkezi kategorileri build'de üretilir (kategori slug'ları her dilde aynı). */
export function generateStaticParams() {
  return STATIC_HELP_CATEGORIES.map((c) => ({ categorySlug: c.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; categorySlug: string }>
}): Promise<Metadata> {
  const { categorySlug, locale: loc } = await params
  if (!isSiteLocale(loc)) return { title: getHelpCenterUiStrings('tr').metaCategoryNotFoundTitle }
  const locale = loc as SiteLocale
  const ui = getHelpCenterUiStrings(locale)
  const cat = await fetchHelpCategoryPage(categorySlug, locale)
  if (!cat) return { title: ui.metaCategoryNotFoundTitle }
  const site = getSiteName()
  const titleBase = cat.title?.trim() ?? ui.categoryFallbackTitle
  const title =
    site && !titleBase.includes('|')
      ? `${titleBase} | ${ui.metaCategoryTitleSuffix} | ${site}`
      : `${titleBase} | ${ui.metaCategoryTitleSuffix}`
  const description =
    cat.shortDescription?.trim() || ui.metaCategoryDescriptionFallback(cat.title ?? ui.categoryFallbackTitle)
  return buildPageMetadata({
    locale,
    path: `/yardim-merkezi/kategori/${categorySlug}`,
    title,
    description: description.slice(0, 160),
  })
}

export default async function HelpCategoryListingPage({
  params,
}: {
  params: Promise<{ locale: string; categorySlug: string }>
}) {
  const { categorySlug, locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getHelpCenterUiStrings(locale)

  const [cat, topics] = await Promise.all([
    fetchHelpCategoryPage(categorySlug, locale),
    fetchHelpCategoriesWithArticles(locale),
  ])
  if (!cat) notFound()

  const articles = cat.articles ?? []

  // FAQPage değil ItemList: bu sayfada yalnızca kısaltılmış özetler
  // görünüyor, tam cevaplar değil — FAQPage burada görünen içerikle
  // eşleşmezdi. Makale listesi için ItemList doğru şema.
  const itemListSchema = buildItemListSchema(
    articles
      .filter((a): a is typeof a & { slug: string; title: string } => Boolean(a.slug && a.title))
      .map((a) => ({
        name: a.title,
        url: withLocalePath(locale, `/yardim-merkezi/${categorySlug}/${a.slug}`),
      }))
  )

  return (
    <div className="min-h-screen bg-white">
      <JsonLd data={itemListSchema} />
      <div className={styles.page}>
        <header className={styles.topicHead}>
          <Breadcrumb
            items={[
              { label: ui.breadcrumbHome, href: withLocalePath(locale, '/') },
              { label: ui.breadcrumbHelp, href: withLocalePath(locale, '/yardim-merkezi') },
              { label: cat.title ?? ui.categoryFallbackTitle },
            ]}
          />
          <h1 className="pageSectionHeading">{cat.title}</h1>
          {cat.shortDescription ? <p className={styles.panelText}>{cat.shortDescription}</p> : null}
        </header>

        <nav aria-label={ui.topicsTitle} className={tabStyles.tabs}>
          {topics.map((t) =>
            t.slug ? (
              <Link
                key={t._id}
                href={withLocalePath(locale, `/yardim-merkezi/kategori/${t.slug}`)}
                aria-current={t.slug === categorySlug ? 'page' : undefined}
                className={tabStyles.tab}
              >
                <HelpIcon topic={t.slug} name={t.iconName} className={styles.tabIcon} />
                {t.title}
              </Link>
            ) : null
          )}
        </nav>

        {articles.length === 0 ? (
          <p className={styles.empty}>{ui.noArticlesInCategory}</p>
        ) : (
          <ul className={styles.items}>
            {articles.map((a) =>
              a.slug ? (
                <HelpArticleItem
                  key={a._id}
                  href={withLocalePath(locale, `/yardim-merkezi/${categorySlug}/${a.slug}`)}
                  title={a.title ?? ui.articleFallbackTitle}
                  shortDescription={a.shortDescription}
                  headingLevel="h2"
                />
              ) : null
            )}
          </ul>
        )}

        <HelpContact locale={locale} />
      </div>
    </div>
  )
}
