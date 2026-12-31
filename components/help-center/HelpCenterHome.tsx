'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Search, X } from 'lucide-react'
import { HelpIcon } from '@/components/help-center/helpIcons'
import { withLocalePath } from '@/lib/i18n/paths'
import HelpSupportCTA from '@/components/help-center/HelpSupportCTA'
import type { HelpArticleListItem, HelpCategoryWithArticles } from '@/lib/sanity/types/helpCenter'
import type { SiteLocale } from '@/lib/i18n/config'
import { getHelpCenterUiStrings, helpSearchLocaleTag } from '@/lib/i18n/strings/helpCenter'
import faqStyles from '@/components/FAQAccordion.module.css'
import styles from './HelpCenter.module.css'

/** Uzun konularda ilk açılışta görünen soru sayısı; geriye tek soru kalacaksa hepsi gösterilir. */
const VISIBLE_QUESTIONS = 5

function normalizeSearch(s: string, locale: SiteLocale) {
  return s.toLocaleLowerCase(helpSearchLocaleTag(locale)).trim()
}

function articleMatches(q: string, locale: SiteLocale, title?: string | null, answer?: string | null) {
  if (!q) return true
  const n = normalizeSearch(q, locale)
  return normalizeSearch(title ?? '', locale).includes(n) || normalizeSearch(answer ?? '', locale).includes(n)
}

type Props = {
  categories: HelpCategoryWithArticles[]
  whatsappHref: string | null
  locale: SiteLocale
  contactHref: string
}

export default function HelpCenterHome({ categories, whatsappHref, locale, contactHref }: Props) {
  const ui = useMemo(() => getHelpCenterUiStrings(locale), [locale])
  const [search, setSearch] = useState('')
  const [openArticleId, setOpenArticleId] = useState<string | null>(null)
  const [expandedTopics, setExpandedTopics] = useState<string[]>([])

  const query = search.trim()

  const topics = useMemo(
    () =>
      categories
        .map((c) => ({
          id: c._id,
          anchor: `konu-${c.slug ?? c._id}`,
          slug: c.slug ?? null,
          iconName: c.iconName ?? null,
          title: c.title ?? ui.categoryFallbackTitle,
          description: c.shortDescription?.trim() || null,
          articles: c.articles ?? [],
        }))
        .filter((t) => t.articles.length > 0),
    [categories, ui.categoryFallbackTitle],
  )

  const groups = useMemo(
    () =>
      topics
        .map((t) => ({
          ...t,
          articles: t.articles.filter((a) => articleMatches(query, locale, a.title, a.answer)),
        }))
        .filter((t) => t.articles.length > 0),
    [topics, query, locale],
  )
  const resultCount = groups.reduce((n, g) => n + g.articles.length, 0)

  const toggleTopic = (id: string) =>
    setExpandedTopics((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const renderArticle = (a: HelpArticleListItem, categorySlug: string | null, hidden: boolean) => {
    const isOpen = openArticleId === a._id
    const panelId = `help-answer-${a._id}`
    const buttonId = `help-question-${a._id}`
    const articleHref =
      categorySlug && a.slug ? withLocalePath(locale, `/yardim-merkezi/${categorySlug}/${a.slug}`) : null
    return (
      <div key={a._id} className={faqStyles.accordionItem} hidden={hidden}>
        <h3 className="m-0">
          <button
            type="button"
            id={buttonId}
            className={`${faqStyles.accordionItemLine} ${styles.question}`}
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setOpenArticleId(isOpen ? null : a._id)}
          >
            <ChevronDown
              className={faqStyles.accordionItemIcon}
              data-open={isOpen ? 'true' : 'false'}
              strokeWidth={2}
              aria-hidden
            />
            <span className={faqStyles.accordionItemTitle}>{a.title ?? ui.articleFallbackTitle}</span>
          </button>
        </h3>
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className={faqStyles.accordionItemContent}
          data-open={isOpen ? 'true' : 'false'}
          aria-hidden={!isOpen}
        >
          <div className={faqStyles.accordionItemContentInner}>
            <p className={faqStyles.accordionItemParagraph}>{a.answer?.trim() || ui.articleBodyEmpty}</p>
            {articleHref ? (
              <Link href={articleHref} tabIndex={isOpen ? 0 : -1} className={styles.textLink}>
                {ui.openArticle}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white">
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className="pageSectionHeading">{ui.metaHelpTitleFallback}</h1>
          <p className={styles.heroText}>{ui.metaHelpDescriptionFallback}</p>

          <div className={styles.searchBox}>
            <label htmlFor="help-center-search" className="sr-only">
              {ui.searchLabelSrOnly}
            </label>
            <Search className={styles.searchIcon} strokeWidth={1.75} aria-hidden />
            <input
              id="help-center-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ui.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className={styles.searchInput}
            />
            {search ? (
              <button type="button" onClick={() => setSearch('')} aria-label={ui.clearSearch} className={styles.searchClear}>
                <X size={18} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <div className={styles.page}>
        {/* Arama sırasında konu kartları yerini sonuçlara bırakır. */}
        {!query && topics.length > 0 ? (
          <nav aria-label={ui.topicsTitle} className={styles.topics}>
            {topics.map((t) => (
              <a key={t.id} href={`#${t.anchor}`} className={styles.topic}>
                <HelpIcon topic={t.slug} name={t.iconName} className={styles.topicIcon} />
                <span className={styles.topicBody}>
                  <span className={styles.topicTitle}>{t.title}</span>
                  {t.description ? <span className={styles.topicText}>{t.description}</span> : null}
                  <span className={styles.topicCount}>{ui.questionCount(t.articles.length)}</span>
                </span>
              </a>
            ))}
          </nav>
        ) : null}

        <p className={query ? styles.resultCount : 'sr-only'} role="status">
          {query && resultCount > 0 ? ui.searchCountListed(resultCount) : ''}
        </p>

        {groups.length === 0 ? (
          <p className={styles.empty}>{query ? ui.homeEmptySearch : ui.homeEmptyNoArticles}</p>
        ) : (
          groups.map((group) => {
            const hasMore = !query && group.articles.length > VISIBLE_QUESTIONS + 1
            const expanded = !hasMore || expandedTopics.includes(group.id)
            return (
              <section key={group.id} id={group.anchor} className={styles.group} aria-labelledby={`${group.anchor}-baslik`}>
                <div className={styles.groupHead}>
                  <HelpIcon topic={group.slug} name={group.iconName} className={styles.groupIcon} />
                  <div className="min-w-0">
                    <h2 id={`${group.anchor}-baslik`} className={`tourSectionHeading ${styles.groupTitle}`}>
                      {group.slug ? (
                        <Link href={withLocalePath(locale, `/yardim-merkezi/kategori/${group.slug}`)}>{group.title}</Link>
                      ) : (
                        group.title
                      )}
                    </h2>
                    <p className={styles.groupCount}>{ui.questionCount(group.articles.length)}</p>
                  </div>
                </div>

                <div className={`${faqStyles.tour} min-w-0`}>
                  <div className={faqStyles.faqList}>
                    {group.articles.map((a, i) => renderArticle(a, group.slug, !expanded && i >= VISIBLE_QUESTIONS))}
                  </div>
                  {hasMore ? (
                    <button
                      type="button"
                      className={styles.moreButton}
                      aria-expanded={expanded}
                      onClick={() => toggleTopic(group.id)}
                    >
                      <span>{expanded ? ui.showFewerQuestions : ui.showAllQuestions(group.articles.length)}</span>
                      <ChevronDown size={18} strokeWidth={2} data-open={expanded ? 'true' : 'false'} aria-hidden />
                    </button>
                  ) : null}
                </div>
              </section>
            )
          })
        )}

        <HelpSupportCTA
          whatsappHref={whatsappHref}
          className="mt-14 lg:mt-20"
          heading={ui.supportHeading}
          description={ui.supportBody}
          whatsappCta={ui.supportWhatsappCta}
          whatsappUnavailable={ui.supportWhatsappMissing}
          contactLabel={ui.supportContactCta}
          contactHref={contactHref}
          layout="row"
        />
      </div>
    </div>
  )
}
