import { client } from '@/lib/sanity'
import { getBlogPosts } from '@/lib/blog'
import { blogCoverUrl } from '@/lib/blog/cover'
import type { BlogRecord } from '@/lib/blog/types'
import { blogPageMetaQuery, blogPageQuery } from '@/lib/queries'
import CompactBlogCard from '@/components/blog/CompactBlogCard'
import { getSiteName } from '@/lib/seo'
import { buildPageMetadata } from '@/lib/seo/buildPageMetadata'
import type { Metadata } from 'next'
import styles from './blog.module.css'
import { notFound } from 'next/navigation'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { mergeBlogPageLocale, mergeBlogPageSeoForLocale } from '@/lib/i18n/mergeBlogPageLocale'
import { mergeBlogForLocale } from '@/lib/i18n/mergeBlogForLocale'
import { tourFieldHasManualTranslation } from '@/lib/i18n/mergeTourForLocale'
import { getBlogPageUiStrings, BLOG_SECTION_TITLE, BLOG_PAGE_LEAD } from '@/lib/i18n/strings/blogPage'
import { translateText } from '@/lib/i18n/runtimeTranslate'
import { LISTING_HEADINGS } from '@/lib/i18n/strings/listingHeadings'
import StandardPageLd from '@/components/seo/StandardPageLd'

const siteName = getSiteName()

type BlogItem = BlogRecord

interface BlogPageContent {
  seo?: { metaTitle?: string | null; metaDescription?: string | null } | null
  heroTitle?: string
  heroHighlightTitlePart?: string
  heroDescription?: string
  emptyListMessage?: string
  pageTranslations?: unknown
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale: loc } = await params
  const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'
  const ui = getBlogPageUiStrings(locale)

  try {
    const row = await client.fetch<{
      seo?: { metaTitle?: string | null; metaDescription?: string | null } | null
      pageTranslations?: { en?: Record<string, unknown>; de?: Record<string, unknown> }
    } | null>(blogPageMetaQuery)
    const seo = mergeBlogPageSeoForLocale(
      row?.seo as Record<string, unknown> | undefined,
      row?.pageTranslations,
      locale,
    ) as { metaTitle?: string | null; metaDescription?: string | null } | null | undefined
    const titleBase = seo?.metaTitle?.trim() ?? ui.blogListTitleSuffix
    const title =
      titleBase.includes('|') || !siteName
        ? titleBase
        : `${titleBase} | ${siteName}`
    const description =
      seo?.metaDescription?.trim()?.slice(0, 160) ?? ui.blogListDefaultDescription
    return buildPageMetadata({ locale, path: '/blog', title, description })
  } catch {
    const title = siteName ? `${ui.blogListTitleSuffix} | ${siteName}` : ui.blogListTitleSuffix
    return buildPageMetadata({ locale, path: '/blog', title, description: ui.blogListDefaultDescription })
  }
}

export default async function BlogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getBlogPageUiStrings(locale)

  let pageContent: BlogPageContent | null = null
  const blogs: BlogItem[] = await getBlogPosts()

  try {
    const content = await client.fetch<BlogPageContent | null>(blogPageQuery)
    const mergedPage = mergeBlogPageLocale(
      (content ?? null) as unknown as Record<string, unknown> | null,
      locale,
    ) as BlogPageContent | null
    pageContent = mergedPage
  } catch (err) {
    console.error('Blog page fetch error:', err)
  }

  // Başlık ve spot artık sabit (bkz. blogPage.ts): kısa ve anasayfadaki
  // blog bölümüyle aynı olması istendi. Sanity'deki heroTitle /
  // heroHighlightTitlePart / heroDescription alanları artık okunmuyor —
  // oradaki metin uzun bir paragraftı. emptyListMessage ve SEO alanları
  // CMS'ten gelmeye devam ediyor.
  const heroTitle = BLOG_SECTION_TITLE[locale]
  const leadText = BLOG_PAGE_LEAD[locale]

  const emptyMsg =
    pageContent?.emptyListMessage ??
    (locale === 'tr'
      ? 'Henüz blog yazısı yok.'
      : locale === 'en'
        ? 'No blog posts yet.'
        : locale === 'de'
          ? 'Noch keine Blogbeiträge.'
          : 'Пока нет записей в блоге.')

  const blogCards = await Promise.all(
    (blogs ?? []).map(async (blog) => {
      const rawBlog = blog as unknown as Record<string, unknown>
      const merged = mergeBlogForLocale(rawBlog, locale) as unknown as BlogItem
      const coverImageUrl =
        blogCoverUrl(merged.coverImage, 1200, 800)
      const title = tourFieldHasManualTranslation(rawBlog, locale, 'title')
        ? merged.title
        : await translateText(merged.title, locale)
      const excerpt = merged.excerpt
        ? tourFieldHasManualTranslation(rawBlog, locale, 'excerpt')
          ? merged.excerpt
          : await translateText(merged.excerpt, locale)
        : null
      return {
        id: blog._id,
        post: {
          _id: merged._id,
          title,
          slug: merged.slug,
          coverImageUrl,
          coverImageAlt: merged.coverImage?.alt ?? null,
          excerpt,
          publishDate: merged.publishDate ?? null,
          readingTime: merged.readingTime ?? null,
          readTime: merged.readTime ?? null,
        },
      }
    })
  )

  return (
    <div className={styles.main}>
      <StandardPageLd type="CollectionPage" locale={locale} path="/blog" name={heroTitle} description={leadText || undefined} />
      <section className={styles.hero}>
        <div className={styles.heroContainer}>
          <h1 className="pageSectionHeading text-center">{heroTitle}</h1>
          <p className={styles.heroLead}>{leadText}</p>
        </div>
      </section>

      <section className={styles.gridSection}>
        <div className={styles.gridContainer}>
          <h2 className="sr-only">{LISTING_HEADINGS.blog[locale]}</h2>
          {blogCards.length > 0 ? (
            <div className={styles.blogsGrid}>
              {blogCards.map(({ id, post }, i) => (
                <CompactBlogCard
                  key={id}
                  post={post}
                  locale={locale}
                  noImageLabel={ui.noCoverImage}
                  featured={i === 0}
                  imageSizes={
                    i === 0
                      ? '(max-width: 1024px) 100vw, 700px'
                      : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
                  }
                />
              ))}
            </div>
          ) : (
            <p className={styles.empty}>{emptyMsg}</p>
          )}
        </div>
      </section>
    </div>
  )
}
