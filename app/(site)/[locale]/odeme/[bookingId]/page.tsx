import { notFound } from 'next/navigation'
import { Check, CircleSlash, Lock, LockKeyhole } from 'lucide-react'
import type { Metadata } from 'next'
import { validateBookingAccessToken } from '@/lib/bookingAccessToken'
import { getPaymentLinkSummary } from '@/lib/paymentLink'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { paymentLinkPageCopy } from '@/lib/i18n/bookingFlowLocale'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import { customerTicketViewUrl } from '@/lib/siteUrls'
import PayNowButton from '@/components/payment-link/PayNowButton'
import { Heading, HelpContacts, Intro, Pair, Rows, StatusScreen, TourPhoto } from '@/components/booking-confirmation/TicketParts'
import { getBookingConfirmationUi } from '@/components/booking-confirmation/bookingConfirmationUi'
import styles from '@/components/booking-confirmation/Ticket.module.css'
import { formatMoney } from '@/lib/money'
import { helpContactFor } from '@/lib/supportContact'
import { fetchTourHeroImageUrl } from '@/lib/tourPhoto'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Tek bir rezervasyona özel ödeme linki sayfası — bilet sayfasıyla aynı
// gerekçeyle noindex (bkz. bilet/[bookingId]/page.tsx).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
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
        icon={Lock}
        title={copy.accessDeniedTitle}
        text={copy.accessDeniedBody}
        action={{ label: copy.homeCta, href: homePath }}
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
        icon={Check}
        tone="green"
        title={copy.alreadyPaidTitle}
        text={copy.alreadyPaidBody}
        action={{ label: copy.viewTicketCta, href: viewTicketUrl }}
      />
    )
  }

  // Kart denemesi başarısız olduysa (`failed`) müşteri aynı linkten yeniden deneyebilir.
  const isRetry = summary.status === 'failed'
  if ((summary.status !== 'pending' && !isRetry) || summary.datePassed) {
    return (
      <StatusScreen
        icon={CircleSlash}
        title={copy.unavailableTitle}
        text={copy.unavailableBody}
        action={{ label: copy.homeCta, href: homePath }}
      />
    )
  }

  const money = (amount: number) => formatMoney(amount, summary.currency, locale)
  const ui = getBookingConfirmationUi(locale)
  const remaining = Math.max(0, Math.round((summary.totalPrice - summary.amountDue) * 100) / 100)
  const photo = await fetchTourHeroImageUrl(summary.tourId)

  return (
    <div className={styles.page}>
      <Intro title={copy.greeting(summary.customerFirstName || '—')} text={summary.tourTitle} />
      {isRetry ? (
        <p role="status" className={styles.notice}>
          {copy.retryNotice}
        </p>
      ) : null}
      <TourPhoto src={photo} alt={summary.tourTitle} />
      <Pair
        items={[
          { label: copy.dateLabel, value: summary.date ? formatTicketDate(summary.date, locale) : '—' },
          { label: ui.departureTimeLabel, value: summary.time ?? '—' },
        ]}
      />

      <div className={styles.amountBox}>
        <p>{copy.amountDue}</p>
        <p className={styles.amount}>{money(summary.amountDue)}</p>
        <PayNowButton
          bookingId={summary.bookingId}
          token={token}
          label={copy.payNowCta}
          processingLabel={copy.processing}
          errorFallback={copy.errorGeneric}
          locale={locale}
        />
        <p className={styles.secure}>
          <LockKeyhole strokeWidth={1.75} aria-hidden />
          {copy.secureNote}
        </p>
      </div>

      <section className={styles.section}>
        <Heading locale={locale}>{copy.detailsTitle}</Heading>
        <Rows
          rows={[
            { label: copy.guestLabel, value: [summary.customerFirstName, summary.customerLastName].filter(Boolean).join(' ') },
            { label: copy.tourLabel, value: summary.tourTitle },
            { label: copy.classLabel, value: summary.className },
            { label: copy.guestsLabel, value: copy.guestsLine(summary.counts) },
            { label: copy.totalLabel, value: money(summary.totalPrice) },
            remaining > 0 && { label: copy.remainingLabel, value: money(remaining) },
          ]}
        />
      </section>

      <section className={styles.section}>
        <Heading locale={locale}>{ui.needHelpTitle}</Heading>
        <p style={{ marginTop: 10 }}>{ui.helpText}</p>
        <HelpContacts contact={helpContactFor(`${summary.tourTitle} · #${summary.bookingId.slice(0, 8).toUpperCase()}`)} />
      </section>
    </div>
  )
}
