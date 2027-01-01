import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ManageBookingClient from './ManageBookingClient'
import PlainHeader from '@/components/booking-confirmation/PlainHeader'
import { getSiteName } from '@/lib/seo'
import { withLocalePath } from '@/lib/i18n/paths'
import { helpContactFor } from '@/lib/supportContact'
import { isSiteLocale, type SiteLocale } from '@/lib/i18n/config'

const siteName = getSiteName()
export const metadata = {
  title: siteName ? `Rezervasyonumu Yönet | ${siteName}` : 'Rezervasyonumu Yönet',
  description: 'Rezervasyonunuzu görüntüleyin, biletinizi sitede açın veya iptal edin.',
  // Müşteriye özel rezervasyon sorgulama ekranı — arama sonuçlarında
  // gösterilecek genel bir içerik değil.
  robots: { index: false, follow: false },
}

export default async function RezervasyonYonetPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ bookingId?: string }>
}) {
  const { locale: raw } = await params
  if (!isSiteLocale(raw)) notFound()
  const locale = raw as SiteLocale
  const sp = await searchParams
  const bookingId = typeof sp.bookingId === 'string' ? sp.bookingId.trim() : ''

  return (
    <div className="min-h-screen bg-white">
      <PlainHeader href={withLocalePath(locale, '/')} />
      <Suspense fallback={null}>
        <ManageBookingClient
          initialBookingId={bookingId}
          locale={locale}
          contact={helpContactFor(`Merhaba, rezervasyonum hakkında bir sorum var.${bookingId ? ` Rezervasyon no: ${bookingId.slice(0, 8).toUpperCase()}` : ''}`)}
        />
      </Suspense>
    </div>
  )
}
