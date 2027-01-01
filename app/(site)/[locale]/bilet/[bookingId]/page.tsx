import { notFound } from 'next/navigation'
import { Lock } from 'lucide-react'
import type { Metadata } from 'next'
import { validateBookingAccessToken } from '@/lib/bookingAccessToken'
import { getBookingConfirmationData } from '@/lib/bookingConfirmation'
import BookingConfirmationView from '@/components/booking-confirmation/BookingConfirmationView'
import { StatusScreen } from '@/components/booking-confirmation/TicketParts'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import { boardingPassPageCopy } from '@/lib/i18n/bookingFlowLocale'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Tek bir rezervasyona özel, token ile erişilen bilet sayfası — arama
// motorlarının taraması/indekslemesi için hiçbir değeri yok, tersine
// müşteri verisini sızdırma riski var. robots.txt'teki disallow'a ek
// olarak (savunma derinliği) burada da noindex.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function BiletPage({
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

  const valid = await validateBookingAccessToken(bookingId, token)
  if (!valid) {
    const copy = boardingPassPageCopy(locale)
    return (
      <StatusScreen
        icon={Lock}
        title={copy.accessDeniedTitle}
        text={copy.accessDeniedBody}
        action={{ label: copy.homeCta, href: withLocalePath(locale, '/') }}
      />
    )
  }

  const data = await getBookingConfirmationData(bookingId, locale)
  if (!data) notFound()

  return <BookingConfirmationView data={data} ticketPage />
}
