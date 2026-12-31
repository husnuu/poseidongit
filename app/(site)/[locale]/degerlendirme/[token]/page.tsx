import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { findRequestByToken, getReviewByRequest, updateRequest } from '@/lib/reviews/db'
import { REVIEW_PAGE_TEXT, defaultDisplayName, reviewDateLabel } from '@/lib/reviews/text'
import type { GuestReview, ReviewRequest } from '@/lib/reviews/types'
import ReviewForm, { StarsDisplay } from '@/components/reviews/ReviewForm'

// Kişiye özel (e-postadaki token) sayfa: her istekte okunur, indekslenmez.
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const t = REVIEW_PAGE_TEXT[isSiteLocale(locale) ? locale : 'tr']
  return { title: t.metaTitle, robots: { index: false, follow: false } }
}

function Hero({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="relative overflow-hidden bg-[linear-gradient(180deg,#e3f0fb_0%,#eef6fd_100%)] px-5 pb-24 pt-12 text-center sm:pb-28 sm:pt-16">
      <h1 className="mx-auto max-w-[620px] text-[length:var(--fs-page-title)] font-extrabold leading-[1.2] text-[#131719] [-webkit-text-stroke:0.3px_currentColor]">
        {title}
      </h1>
      {sub ? <p className="mx-auto mt-3 max-w-[560px] text-[15px] text-[#4a5561] sm:text-base">{sub}</p> : null}
      <svg
        aria-hidden
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[-1px] h-[38px] w-full text-white sm:h-[56px]"
      >
        <path
          fill="currentColor"
          d="M0 48c80-22 160-22 240 0s160 22 240 0 160-22 240 0 160 22 240 0 160-22 240 0 160 22 240 0v32H0z"
        />
      </svg>
    </div>
  )
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-[1] mx-auto -mt-14 mb-16 w-[calc(100%-32px)] max-w-[560px] rounded-xl border border-[#e7ebf0] bg-white px-5 py-8 shadow-[0_12px_40px_-18px_rgba(19,23,25,0.25)] sm:-mt-16 sm:px-10 sm:py-10">
      {children}
    </div>
  )
}

function Message({ title, body, locale, rating }: { title: string; body: string; locale: SiteLocale; rating?: number }) {
  const t = REVIEW_PAGE_TEXT[locale]
  return (
    <div className="text-center" data-testid="review-message">
      {rating ? (
        <div className="mb-4 flex justify-center">
          <StarsDisplay value={rating} label={`${t.yourRating}: ${rating}/5`} />
        </div>
      ) : null}
      <h2 className="text-[22px] font-extrabold text-[#131719]">{title}</h2>
      <p className="mx-auto mt-2 max-w-[420px] text-[15px] leading-relaxed text-[#58595b]">{body}</p>
      <Link
        href={withLocalePath(locale, '/')}
        className="mt-7 inline-flex h-12 items-center justify-center rounded-lg border-2 border-[#2168b8] px-6 text-[14px] font-extrabold uppercase tracking-[0.02em] text-[#2168b8] transition-colors hover:bg-[#2168b8] hover:text-white"
      >
        {t.backHome}
      </Link>
    </div>
  )
}

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; token: string }>
  searchParams: Promise<{ puan?: string }>
}) {
  const { locale: raw, token } = await params
  if (!isSiteLocale(raw)) notFound()
  const locale = raw as SiteLocale
  const t = REVIEW_PAGE_TEXT[locale]

  let request: ReviewRequest | null = null
  let existing: GuestReview | null = null
  let unavailable = false
  try {
    request = await findRequestByToken(token)
    if (request) {
      existing = await getReviewByRequest(request.id)
      if (!request.openedAt) await updateRequest(request.id, { openedAt: new Date().toISOString() }).catch(() => {})
    }
  } catch (e) {
    console.error('[degerlendirme] okunamadı', e instanceof Error ? e.message : e)
    unavailable = true
  }

  if (unavailable || !request) {
    return (
      <div className="bg-white">
        <Hero title={t.metaTitle} />
        <Panel>
          <Message title={unavailable ? t.metaTitle : t.invalidTitle} body={unavailable ? t.unavailableBody : t.invalidBody} locale={locale} />
        </Panel>
      </div>
    )
  }

  const firstName = (request.firstName ?? '').trim().split(/\s+/)[0] ?? ''
  const date = reviewDateLabel(request.tourDate, locale)
  const sub = [request.tourTitle, date].filter(Boolean).join(' · ')
  const puan = Number((await searchParams).puan)
  const initialRating = Number.isInteger(puan) && puan >= 1 && puan <= 5 ? puan : 0

  return (
    <div className="bg-white">
      <Hero title={firstName ? t.greeting(firstName) : t.greetingNoName} sub={sub} />
      <Panel>
        {existing ? (
          <Message title={t.alreadyTitle} body={t.alreadyBody} locale={locale} rating={existing.rating} />
        ) : (
          <ReviewForm
            token={request.token}
            locale={locale}
            initialRating={initialRating}
            defaultName={defaultDisplayName(request.firstName, request.lastName)}
            homeHref={withLocalePath(locale, '/')}
          />
        )}
      </Panel>
    </div>
  )
}
