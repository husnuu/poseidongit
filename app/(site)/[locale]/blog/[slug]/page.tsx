import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { Clock, ArrowLeft } from 'lucide-react'
import { client, urlFor } from '@/lib/sanity'
import { blogAuthorCardQuery } from '@/lib/queries'
import { getBlogPost, getBlogPosts } from '@/lib/blog'
import { blogCoverUrl } from '@/lib/blog/cover'
import type { BlogRecord } from '@/lib/blog/types'
import PhotoCredit from '@/components/blog/PhotoCredit'
import BlogBody from '@/components/blog/BlogBody'
import BlogSection from '@/components/home/BlogSection'
import PostFeedback from '@/components/blog/PostFeedback'
import BlogAuthorCard, { type BlogAuthorCardData } from '@/components/blog/BlogAuthorCard'
import JsonLd from '@/components/seo/JsonLd'
import ShareButton from '@/components/ui/ShareButton'
import { formatBlogReadTime } from '@/lib/i18n/formatBlogReadTime'
import {
  buildBreadcrumbSchema,
  buildBlogPostingSchema,
  absoluteUrl,
  getSiteName,
} from '@/lib/seo'
import styles from './BlogPost.module.css'
import type { SiteLocale } from '@/lib/i18n/config'
import { isSiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { alternateLanguageAbsoluteUrls } from '@/lib/seo/alternateLanguages'
import { ogImageUrl } from '@/lib/seo/brand'
import { mergeBlogForLocale } from '@/lib/i18n/mergeBlogForLocale'
import { tourFieldHasManualTranslation } from '@/lib/i18n/mergeTourForLocale'
import { getBlogPageUiStrings } from '@/lib/i18n/strings/blogPage'
import { dateLocaleForSite } from '@/lib/i18n/dateLocale'
import { translateText, translatePortableTextBlocks, translateTextArray } from '@/lib/i18n/runtimeTranslate'

type BlogPost = BlogRecord

/** Yazarın Sanity'de fotoğrafı yoksa isim baş harflerinden rozet üretilir. */
function authorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.slice(0, 2).map((p) => p[0]?.toLocaleUpperCase('tr') ?? '')
  return letters.join('') || '?'
}

/** Yazar alanı boş yazıların imzası ve şemadaki yayıncı (Gizlilik Politikası'ndaki ticari marka). */
const BLOG_PUBLISHER_NAME = 'Poseidon Tekne Turu'

/** Depodaki kapak site içi yoldur, panelden yüklenen kapak tam adrestir. */
const mediaUrl = (src: string) => (/^https?:\/\//.test(src) ? src : absoluteUrl(src))

const UPDATED_LABEL: Record<SiteLocale, string> = {
  tr: 'Güncellendi',
  en: 'Updated',
  de: 'Aktualisiert',
  ru: 'Обновлено',
}

function formatDate(dateString: string | undefined, dateLocale: string): string {
  if (!dateString) return ''
  try {
    return new Date(dateString).toLocaleDateString(dateLocale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return ''
  }
}

/** Blog yazıları build'de her dil için önceden üretilir (o dilin slug'ıyla; otomatik slug'lar middleware'de Türkçeye çevrilir). */
export async function generateStaticParams() {
  return (await getBlogPosts()).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}): Promise<Metadata> {
  const { slug, locale: loc } = await params
  const locale: SiteLocale = isSiteLocale(loc) ? loc : 'tr'
  const ui = getBlogPageUiStrings(locale)
  const post = await getBlogPost(slug)
  if (!post) return { title: ui.postNotFoundTitle }
  const rawPost = post as unknown as Record<string, unknown>
  const merged = mergeBlogForLocale(rawPost, locale) as unknown as BlogPost
  const siteName = getSiteName()
  const hasManualTitle = tourFieldHasManualTranslation(rawPost, locale, 'title')
  const hasManualSeoTitle = tourFieldHasManualTranslation(rawPost, locale, 'seo')
  const translatedTitle = hasManualTitle ? merged.title : await translateText(merged.title, locale)
  const metaTitleRaw = merged.seo?.metaTitle?.trim() || translatedTitle
  const metaTitle = hasManualSeoTitle || !merged.seo?.metaTitle?.trim()
    ? metaTitleRaw
    : await translateText(metaTitleRaw, locale)
  const title = siteName ? `${metaTitle} | ${ui.blogListTitleSuffix} | ${siteName}` : `${metaTitle} | ${ui.blogListTitleSuffix}`
  const descriptionRaw = merged.seo?.metaDescription?.trim() || merged.excerpt || translatedTitle
  const descriptionTranslated =
    hasManualSeoTitle || !merged.seo?.metaDescription?.trim()
      ? descriptionRaw
      : await translateText(descriptionRaw, locale)
  const description = descriptionTranslated.replace(/\s+/g, ' ').slice(0, 160) || title
  const pathSlug = typeof merged.slug === 'string' ? merged.slug : slug
  const url = absoluteUrl(withLocalePath(locale, `/blog/${pathSlug}`))
  const ogFromSeo = merged.seo?.ogImage?.asset
  const image = ogFromSeo
    ? urlFor(ogFromSeo).width(1200).height(630).url()
    : merged.coverImage?.asset
      ? urlFor(merged.coverImage.asset).width(1200).height(630).url()
      : merged.coverImage?.url
        ? mediaUrl(merged.coverImage.url)
        : ogImageUrl({ title: translatedTitle, locale, kicker: ui.blogListTitleSuffix })
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      languages: alternateLanguageAbsoluteUrls(`/blog/${pathSlug}`),
    },
    openGraph: {
      title,
      description,
      url,
      type: 'article',
      locale: locale === 'tr' ? 'tr_TR' : locale === 'en' ? 'en_US' : locale === 'de' ? 'de_DE' : 'ru_RU',
      ...(siteName ? { siteName } : {}),
      publishedTime: merged.publishDate ?? undefined,
      modifiedTime: merged._updatedAt ?? undefined,
      authors: merged.author ? [merged.author] : undefined,
      images: image ? [{ url: image, width: 1200, height: 630, alt: translatedTitle }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { slug, locale: loc } = await params
  if (!isSiteLocale(loc)) notFound()
  const locale = loc as SiteLocale
  const ui = getBlogPageUiStrings(locale)
  const dateLocale = dateLocaleForSite(locale)

  const [post, allPosts, authorCard] = await Promise.all([
    getBlogPost(slug),
    // "Okumaya devam et" carousel'i — ayrı bir "ilgili yazılar" alanı
    // Sanity'de yok; en yeni yazılardan mevcut olan çıkarılarak besleniyor.
    getBlogPosts().catch(() => [] as BlogPost[]),
    client.fetch<BlogAuthorCardData | null>(blogAuthorCardQuery).catch(() => null),
  ])

  if (!post) notFound()

  const rawPost = post as unknown as Record<string, unknown>
  const merged = mergeBlogForLocale(rawPost, locale) as unknown as BlogPost

  // Okunan yazı hariç, en yeni 4 yazı (başlık/özet locale'e göre birleştirilir).
  const keepReadingPosts = (allPosts ?? [])
    .filter((p) => p?.slug && p.slug !== slug)
    .slice(0, 4)
    .map((p) => {
      const m = mergeBlogForLocale(p as unknown as Record<string, unknown>, locale) as unknown as BlogPost
      return {
        _id: m._id,
        title: m.title ?? null,
        slug: m.slug ?? null,
        excerpt: m.excerpt ?? null,
        publishDate: m.publishDate ?? null,
        readingTime: m.readingTime ?? null,
        readTime: m.readTime ?? null,
        coverImageUrl: blogCoverUrl(m.coverImage, 800, 600),
        coverImageAlt: m.coverImage?.alt ?? null,
      }
    })

  const title = tourFieldHasManualTranslation(rawPost, locale, 'title')
    ? merged.title
    : await translateText(merged.title, locale)
  const excerpt = merged.excerpt
    ? tourFieldHasManualTranslation(rawPost, locale, 'excerpt')
      ? merged.excerpt
      : await translateText(merged.excerpt, locale)
    : merged.excerpt
  const content =
    merged.content && merged.content.length > 0
      ? tourFieldHasManualTranslation(rawPost, locale, 'content')
        ? merged.content
        : await translatePortableTextBlocks(merged.content, locale)
      : merged.content
  const tags =
    merged.tags && merged.tags.length > 0
      ? tourFieldHasManualTranslation(rawPost, locale, 'tags')
        ? merged.tags
        : await translateTextArray(merged.tags, locale)
      : merged.tags

  const coverUrl = merged.coverImage?.asset
    ? urlFor(merged.coverImage.asset).width(1600).height(1000).auto('format').url()
    : merged.coverImage?.url ?? null
  const schemaImage = merged.coverImage?.asset
    ? urlFor(merged.coverImage.asset).width(1200).height(630).url()
    : coverUrl
      ? mediaUrl(coverUrl)
      : undefined

  const pathSlug = typeof merged.slug === 'string' ? merged.slug : slug
  const blogListPath = withLocalePath(locale, '/blog')
  const postPath = withLocalePath(locale, `/blog/${pathSlug}`)
  const postUrl = absoluteUrl(postPath)
  const homeLabel =
    locale === 'tr' ? 'Ana Sayfa' : locale === 'en' ? 'Home' : locale === 'de' ? 'Startseite' : 'Главная'
  const breadcrumbCrumbs = [
    { name: homeLabel, url: withLocalePath(locale, '/') },
    { name: ui.blogListTitleSuffix, url: blogListPath },
    { name: title, url: postPath },
  ]
  // Yalnızca JSON-LD: sayfada tam breadcrumb yerine tek bir "← Blog"
  // bağlantısı var (referans tasarım). Şema arama sonucundaki kırıntı
  // yolunu beslemeye devam ediyor.
  const breadcrumbSchema = buildBreadcrumbSchema(breadcrumbCrumbs)
  // Yazar alanı boşsa yazı işletme adına yayımlanmış sayılır (görünen imza da
  // şema da aynı); yayın tarihi yoksa belgenin oluşturulma tarihi kullanılır.
  const authorName = merged.author?.trim() || null
  const bylineName = authorName ?? BLOG_PUBLISHER_NAME
  const authorPhoto = authorCard?.photoUrl && authorCard.name?.trim() === bylineName ? authorCard.photoUrl : null
  const publishedAt = merged.publishDate ?? merged._createdAt ?? null
  const updatedAt = merged._updatedAt ?? null
  const showUpdated =
    Boolean(publishedAt && updatedAt) && new Date(updatedAt!).getTime() - new Date(publishedAt!).getTime() > 24 * 60 * 60 * 1000
  const blogPostingSchema = buildBlogPostingSchema({
    title,
    description: excerpt ?? undefined,
    url: postUrl,
    image: schemaImage,
    datePublished: publishedAt ?? undefined,
    dateModified: updatedAt ?? undefined,
    author: authorName ?? undefined,
    publisherName: BLOG_PUBLISHER_NAME,
  })

  return (
    <div className="min-h-screen bg-white">
      <JsonLd data={breadcrumbSchema} />
      <JsonLd data={blogPostingSchema} />
      <article className={styles.article}>
        {/* Referansta tam breadcrumb yerine tek bir geri bağlantısı var. */}
        <Link href={blogListPath} className={styles.backLink}>
          <ArrowLeft className={styles.backIcon} size={17} strokeWidth={2} aria-hidden />
          {ui.blogListTitleSuffix}
        </Link>
        <header className={styles.header}>
          <h1 className={`${styles.title} pageHeroTitleStroke`}>{title}</h1>

          {excerpt && <p className={styles.lead}>{excerpt}</p>}

          <div className={styles.authorRow}>
              {authorPhoto ? (
                <Image src={authorPhoto} alt="" width={40} height={40} className={styles.avatarPhoto} />
              ) : (
                <span className={styles.avatar} aria-hidden>
                  {authorInitials(bylineName)}
                </span>
              )}
              <div className={styles.byline}>
              <span className={styles.authorName} translate={authorName ? undefined : 'no'}>
                {bylineName}
              </span>
              {(publishedAt || updatedAt) && (
                <span className={styles.updatedWrap}>
                  <Clock className={styles.updatedIcon} size={17} strokeWidth={1.75} aria-hidden />
                  {/* "24 Eylül 2026 · 4 dk okuma" (kartla aynı yayın tarihi); sonradan
                      güncellendiyse güncelleme tarihi de yazılır (şemadaki dateModified). */}
                  <span>
                    {publishedAt && <time dateTime={publishedAt}>{formatDate(publishedAt, dateLocale)}</time>}
                    {[formatBlogReadTime(merged, ui.readTimeSuffix)]
                      .filter(Boolean)
                      .map((t) => ` · ${t}`)
                      .join('')}
                    {showUpdated && updatedAt && (
                      <>
                        {` · ${UPDATED_LABEL[locale]}: `}
                        <time dateTime={updatedAt}>{formatDate(updatedAt, dateLocale)}</time>
                      </>
                    )}
                  </span>
                </span>
              )}
              </div>
              <ShareButton
                title={title}
                description={excerpt ?? undefined}
                imageUrl={coverUrl ?? undefined}
                path={postPath}
                locale={locale}
                className={styles.shareBtn}
              />
          </div>
        </header>

        <hr className={styles.headerDivider} />

        {coverUrl && (
          <div className={styles.coverWrap}>
            <Image
              src={coverUrl}
              alt={merged.coverImage?.alt || title}
              width={1600}
              height={1000}
              sizes="(max-width: 840px) 100vw, 800px"
              className={styles.coverImage}
              priority
            />
          </div>
        )}
        {coverUrl && merged.coverImage?.credit && (
          <p className={styles.coverCredit}>
            <PhotoCredit photo={merged.coverImage} locale={locale} />
          </p>
        )}

        {content && content.length > 0 && (
          <BlogBody content={content} locale={locale} />
        )}

        {tags && tags.length > 0 && (
          <div className={styles.tags}>
            {tags.map((tag) => (
              <span key={tag} className={styles.tag}>
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Kullanıcı tercihiyle yalnızca görsel — oy kaydedilmiyor
            (bkz. PostFeedback.tsx). */}
        <PostFeedback slug={slug} locale={locale} />

        {/* Yazının sonu: geniş paylaş butonu (kart köşesindekiyle aynı
            SharePopup'ı açar, yalnızca etiketli ve tam genişlikte). */}
        <div className={styles.shareRow}>
          <ShareButton
            title={title}
            description={excerpt ?? undefined}
            imageUrl={coverUrl ?? undefined}
            path={postPath}
            locale={locale}
            label={ui.shareThisPost}
            className={styles.shareWideBtn}
          />
        </div>

        {/* Yazar/kaptan kartı — içerik Sanity'deki gerçek host kaydından. */}
        <BlogAuthorCard author={authorCard} locale={locale} />
      </article>

      {/* "Okumaya devam et" — ana sayfadaki blog carousel'i, yazı altı için
          sade varyantıyla (sola yaslı küçük koyu başlık, CTA yok). */}
      {keepReadingPosts.length > 0 && (
        <BlogSection
          data={{ enabled: true, posts: keepReadingPosts }}
          locale={locale}
          noImageLabel={ui.noCoverImage}
          heading={ui.keepReadingHeading}
          variant="compact"
        />
      )}
    </div>
  )
}
