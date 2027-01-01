'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Search, X } from 'lucide-react'
import HelpArticleItem from '@/components/help-center/HelpArticleItem'
import { HelpIcon } from '@/components/help-center/helpIcons'
import TabBar from '@/components/ui/TabBar'
import { withLocalePath } from '@/lib/i18n/paths'
import type { HelpCategoryWithArticles } from '@/lib/sanity/types/helpCenter'
import type { SiteLocale } from '@/lib/i18n/config'
import { getHelpCenterUiStrings, helpSearchLocaleTag } from '@/lib/i18n/strings/helpCenter'
import styles from './HelpCenter.module.css'

/** Fotoğraflı rehber kartları: misafirin tur gününden önce en çok baktığı sorular. */
const GUIDES = [
  { topic: 'tur-detaylari-program', article: 'tekne-nereden-kalkiyor-adres-nedir', photo: '/images/yardim/marina.jpg' },
  { topic: 'tur-detaylari-program', article: 'hangi-koylara-adalara-gidiyoruz', photo: '/images/yardim/turkuaz-koy.jpg' },
  { topic: 'tur-detaylari-program', article: 'ogle-yemegi-dahil-mi', photo: '/images/yardim/izgara-tabak.jpg' },
  { topic: 'pratik-bilgiler', article: 'yanimda-ne-getirmeliyim', photo: '/images/yardim/plaj-cantasi.jpg' },
]

/** Aksansız ve ek almış yazımlar da bulunsun: "cocuk" → çocuk, "yemek" → yemeği (k/ğ). */
function searchKey(text: string, locale: SiteLocale) {
  return text
    .toLocaleLowerCase(helpSearchLocaleTag(locale))
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/g/g, 'k')
}

type Props = {
  categories: HelpCategoryWithArticles[]
  locale: SiteLocale
  /** Sayfa sonundaki iletişim seçenekleri (sunucuda hazırlanır). */
  contact: ReactNode
}

export default function HelpCenterHome({ categories, locale, contact }: Props) {
  const ui = useMemo(() => getHelpCenterUiStrings(locale), [locale])
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const words = searchKey(search, locale).split(/\s+/).filter(Boolean)
  const query = words.length > 0
  const matches = (text: string) => words.every((w) => searchKey(text, locale).includes(w))

  const topics = useMemo(
    () =>
      categories
        .filter((c) => c.slug && (c.articles?.length ?? 0) > 0)
        .map((c) => ({
          slug: c.slug!,
          iconName: c.iconName ?? null,
          title: c.title ?? ui.categoryFallbackTitle,
          description: c.shortDescription?.trim() || null,
          articles: (c.articles ?? [])
            .filter((a) => a.slug)
            .map((a) => ({
              id: a._id,
              slug: a.slug!,
              title: a.title ?? ui.articleFallbackTitle,
              answer: a.answer?.trim() || null,
              href: withLocalePath(locale, `/yardim-merkezi/${c.slug}/${a.slug}`),
            })),
        })),
    [categories, locale, ui],
  )

  const guides = GUIDES.flatMap((g) => {
    const article = topics.find((t) => t.slug === g.topic)?.articles.find((a) => a.slug === g.article)
    return article ? [{ ...article, photo: g.photo }] : []
  })

  const results = query
    ? topics.flatMap((t) =>
        t.articles
          .filter((a) => matches(`${a.title} ${a.answer ?? ''}`))
          .map((a) => ({ ...a, topic: t.title, inTitle: matches(a.title) })),
      ).sort((a, b) => Number(b.inTitle) - Number(a.inTitle)) // başlığı eşleşenler önce
    : []

  // Adresteki #konu-… o konunun sekmesini açar (paylaşılan bağlantı, geri tuşu).
  useEffect(() => {
    const openFromHash = () => {
      const index = topics.findIndex((t) => window.location.hash === `#konu-${t.slug}`)
      if (index >= 0) setActiveIndex(index)
    }
    openFromHash()
    window.addEventListener('hashchange', openFromHash)
    return () => window.removeEventListener('hashchange', openFromHash)
  }, [topics])

  const selectTopic = (index: number) => {
    setActiveIndex(index)
    window.history.replaceState(window.history.state, '', `#konu-${topics[index].slug}`)
  }

  return (
    <div className="bg-white">
      <div className={styles.page}>
        <section className={styles.hero}>
          <h1 className="pageSectionHeading">{ui.heroHeading}</h1>
          <form
            role="search"
            className={styles.search}
            onSubmit={(e) => {
              e.preventDefault()
              // Sonuçlar yazarken çıkar; düğme telefonda klavyeyi kapatır, boşken kutuya odaklanır.
              if (query) inputRef.current?.blur()
              else inputRef.current?.focus()
            }}
          >
            <label htmlFor="help-center-search" className="sr-only">
              {ui.searchLabelSrOnly}
            </label>
            <input
              ref={inputRef}
              id="help-center-search"
              type="search"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ui.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className={styles.searchInput}
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  inputRef.current?.focus()
                }}
                aria-label={ui.clearSearch}
                className={styles.searchClear}
              >
                <X size={18} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            <button type="submit" aria-label={ui.searchButton} className={styles.searchSubmit}>
              <Search size={20} strokeWidth={2.5} aria-hidden />
            </button>
          </form>
        </section>

        {topics.length === 0 ? <p className={styles.empty}>{ui.homeEmptyNoArticles}</p> : null}

        <div hidden={!query}>
          <p role="status" className={results.length > 0 ? styles.resultCount : styles.empty}>
            {!query ? '' : results.length > 0 ? ui.searchCountListed(results.length) : ui.homeEmptySearch}
          </p>
          {results.length > 0 ? (
            <ul className={styles.items}>
              {results.map((a) => (
                <HelpArticleItem
                  key={a.id}
                  href={a.href}
                  title={a.title}
                  shortDescription={a.answer}
                  topic={a.topic}
                  headingLevel="h2"
                />
              ))}
            </ul>
          ) : null}
        </div>

        <div hidden={query}>
          {guides.length > 0 ? (
            <section aria-labelledby="help-guides">
              <h2 id="help-guides" className="tourSectionHeading">
                {ui.guidesHeading}
              </h2>
              <ul className={styles.guides}>
                {guides.map((g) => (
                  <li key={g.id} className={styles.guide}>
                    <div className={styles.guidePhoto}>
                      <Image src={g.photo} alt="" fill sizes="(max-width: 767px) 66vw, 280px" />
                    </div>
                    <h3 className={styles.guideTitle}>
                      <Link href={g.href}>{g.title}</Link>
                    </h3>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {topics.length > 0 ? (
            <section className={styles.topics} aria-label={ui.topicsTitle}>
              <TabBar
                label={ui.topicsTitle}
                active={activeIndex}
                onSelect={selectTopic}
                tabs={topics.map((t) => ({
                  id: t.slug,
                  content: (
                    <>
                      <HelpIcon topic={t.slug} name={t.iconName} className={styles.tabIcon} />
                      {t.title}
                    </>
                  ),
                }))}
              />

              {/* Bütün konular sayfada durur, yalnızca seçili olan görünür (arama motorları hepsini okur). */}
              {topics.map((t, i) => (
                <div
                  key={t.slug}
                  role="tabpanel"
                  id={`panel-${t.slug}`}
                  aria-labelledby={`sekme-${t.slug}`}
                  hidden={i !== activeIndex}
                  className={styles.panel}
                >
                  <h2 className={`tourSectionHeading ${styles.panelTitle}`}>
                    <Link href={withLocalePath(locale, `/yardim-merkezi/kategori/${t.slug}`)}>{t.title}</Link>
                  </h2>
                  {t.description ? <p className={styles.panelText}>{t.description}</p> : null}
                  <ul className={styles.items}>
                    {t.articles.map((a) => (
                      <HelpArticleItem key={a.id} href={a.href} title={a.title} shortDescription={a.answer} />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ) : null}
        </div>

        {contact}
      </div>
    </div>
  )
}
