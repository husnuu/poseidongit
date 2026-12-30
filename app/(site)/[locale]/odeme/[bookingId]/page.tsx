import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Hourglass, CheckCircle2, CircleSlash } from 'lucide-react'
import type { Metadata } from 'next'
import { validateBookingAccessToken } from '@/lib/bookingAccessToken'
import { getPaymentLinkSummary } from '@/lib/paymentLink'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { paymentLinkPageCopy } from '@/lib/i18n/bookingFlowLocale'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import { customerTicketViewUrl } from '@/lib/siteUrls'
import PayNowButton from '@/components/payment-link/PayNowButton'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Tek bir rezervasyona özel ödeme linki sayfası — bilet sayfasıyla aynı
// gerekçeyle noindex (bkz. bilet/[bookingId]/page.tsx).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

function fmtPrice(amount: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${amount} ${currency}`
  }
}

function StatusScreen({
  locale,
  icon,
  title,
  body,
  ctaLabel,
  ctaHref,
}: {
  locale: SiteLocale
  icon: React.ReactNode
  title: string
  body: string
  ctaLabel: string
  ctaHref: string
}) {
  void locale
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-6" style={{ fontFamily: 'var(--font-family)' }}>
      <div className="w-full max-w-sm rounded-2xl border border-[#f1f5f9] bg-white p-8 text-center shadow-[0_2px_8px_rgba(19,23,25,0.06)]">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2168b8]">
          {icon}
        </div>
        <h1 className="text-base font-bold text-[#131719]">{title}</h1>
        <p className="mt-2 text-sm text-zinc-500">{body}</p>
        <Link href={ctaHref} className="mt-6 inline-block text-sm font-semibold text-[#2168b8] hover:underline">
          {ctaLabel}
        </Link>
      </div>
    </div>
  )
}

export default async function PaymentLinkPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; bookingId: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { locale: rawLocale, bookingId } = await params
  if (!isSiteLocale(rawLocale)) notFound()
  const locale = rawLocale as SiteLocale
  const { token } = await searchParams
  const copy = paymentLinkPageCopy(locale)
  const homePath = withLocalePath(locale, '/')

  const valid = await validateBookingAccessToken(bookingId, token)
  if (!valid) {
    return (
      <StatusScreen
        locale={locale}
        icon={<Hourglass className="h-6 w-6" aria-hidden />}
        title={copy.accessDeniedTitle}
        body={copy.accessDeniedBody}
        ctaLabel={copy.homeCta}
        ctaHref={homePath}
      />
    )
  }

  const summary = await getPaymentLinkSummary(bookingId)
  if (!summary) notFound()

  const isPaid = summary.status === 'paid' || summary.status === 'confirmed'
  if (isPaid) {
    const viewTicketUrl = customerTicketViewUrl(summary.bookingId, summary.accessToken ?? undefined, locale)
    return (
      <StatusScreen
        locale={locale}
        icon={<CheckCircle2 className="h-6 w-6" aria-hidden />}
        title={copy.alreadyPaidTitle}
        body={copy.alreadyPaidBody}
        ctaLabel={copy.viewTicketCta}
        ctaHref={viewTicketUrl}
      />
    )
  }

  // Kart denemesi başarısız olduysa (`failed`) müşteri aynı linkten yeniden deneyebilir.
  const isRetry = summary.status === 'failed'
  if ((summary.status !== 'pending' && !isRetry) || summary.datePassed) {
    return (
      <StatusScreen
        locale={locale}
        icon={<CircleSlash className="h-6 w-6" aria-hidden />}
        title={copy.unavailableTitle}
        body={copy.unavailableBody}
        ctaLabel={copy.homeCta}
        ctaHref={homePath}
      />
    )
  }

  const dateFormatted = summary.date ? formatTicketDate(summary.date, locale) : ''
  const guestName = [summary.customerFirstName, summary.customerLastName].filter(Boolean).join(' ')
  const guestsLine = copy.guestsLine(summary.counts)
  const remaining = Math.max(0, Math.round((summary.totalPrice - summary.amountDue) * 100) / 100)
  const detailRows: Array<[string, string]> = [
    [copy.guestLabel, guestName],
    [copy.tourLabel, summary.tourTitle],
    [copy.dateLabel, [dateFormatted, summary.time].filter(Boolean).join(' · ')],
    [copy.classLabel, summary.className],
    [copy.guestsLabel, guestsLine],
  ].filter((row): row is [string, string] => !!row[1])

  return (
    <div className="min-h-screen bg-zinc-50" style={{ fontFamily: 'var(--font-family)' }}>
      <div
        className="flex flex-col items-center px-4 pb-12 pt-14 text-center"
        style={{ background: 'linear-gradient(180deg, rgba(33,104,184,0.10) 0%, rgba(33,104,184,0) 100%)' }}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
          <Hourglass className="h-8 w-8 text-[#2168b8]" aria-hidden />
        </div>
        <h1 className="mt-5 max-w-md text-2xl font-black leading-snug text-[#131719] sm:text-[28px]">
          {copy.greeting(summary.customerFirstName || '—')}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-zinc-600">{summary.tourTitle}</p>
        {dateFormatted && (
          <p className="mt-1 text-sm font-semibold text-zinc-500">
            {dateFormatted}
            {summary.time ? ` · ${summary.time}` : ''}
          </p>
        )}
      </div>

      <div className="mx-auto -mt-6 max-w-md px-4 pb-16">
        <div className="rounded-2xl border border-[#f1f5f9] bg-white p-6 shadow-[0_4px_20px_rgba(19,23,25,0.08)]">
          {isRetry && (
            <p role="status" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-relaxed text-amber-900">
              {copy.retryNotice}
            </p>
          )}

          <h2 className="m-0 text-sm font-bold text-[#131719]">{copy.detailsTitle}</h2>
          <dl className="mt-2 divide-y divide-[#f1f5f9]">
            {detailRows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-sm text-zinc-500">{label}</dt>
                <dd className="m-0 text-right text-sm font-semibold text-[#131719]">{value}</dd>
              </div>
            ))}
            {remaining > 0 && (
              <>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-sm text-zinc-500">{copy.totalLabel}</dt>
                  <dd className="m-0 text-right text-sm font-semibold text-[#131719]">
                    {fmtPrice(summary.totalPrice, summary.currency, locale)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-sm text-zinc-500">{copy.remainingLabel}</dt>
                  <dd className="m-0 shrink-0 text-right text-sm font-semibold text-[#131719]">
                    {fmtPrice(remaining, summary.currency, locale)}
                  </dd>
                </div>
              </>
            )}
          </dl>

          <div className="mt-2 flex items-center justify-between border-t border-[#e2e8f0] pt-4">
            <span className="text-sm font-semibold text-zinc-600">{copy.amountDue}</span>
            <span className="text-2xl font-black text-[#131719]">
              {fmtPrice(summary.amountDue, summary.currency, locale)}
            </span>
          </div>
          <div className="mt-5">
            <PayNowButton
              bookingId={summary.bookingId}
              token={token}
              label={copy.payNowCta}
              processingLabel={copy.processing}
              errorFallback={copy.errorGeneric}
            />
          </div>
          <p className="mt-3 text-center text-xs text-zinc-500">{copy.secureNote}</p>
        </div>

        <div className="mt-6 text-center">
          <Link href={homePath} className="text-sm text-zinc-500 hover:text-zinc-700 hover:underline">
            {copy.homeCta}
          </Link>
        </div>
      </div>
    </div>
  )
}
