'use client'

import { useState, useEffect } from 'react'
import StickyBookingCard from '@/components/StickyBookingCard'
import MobileStickyBookingBar from '@/components/MobileStickyBookingBar'
import NextTourDate from '@/components/booking/NextTourDate'
import BookingWizardModal from '@/components/booking/BookingWizardModal'
import { BOOKING_MODAL_OPEN_EVENT } from '@/components/booking/bookingEvents'
import type { TourForBooking } from '@/lib/sanity/bookingTypes'
import type { SiteLocale } from '@/lib/i18n/config'
import { privateTourHasPriceRange, privateTourStartingPrice } from '@/lib/sanity/privateBoats'

interface TourBookingSidebarProps {
  tour: TourForBooking
  locale?: SiteLocale
  /** Optional: pass through from main tour (ticketClasses, bookingCard) for the card display */
  ticketClasses?: TourForBooking['ticketClasses']
  bookingCard?: { fromText?: string; ctaText?: string; urgencyText?: string; trustBadges?: string[] }
  /** Örn. withLocalePath(locale, `/rezervasyon/${slug}`) */
  rezervasyonHref?: string
  /** Yalnızca popüler turda "talepler yoğun" kutusu gösterilir. */
  highDemand?: boolean
}

export default function TourBookingSidebar({
  tour,
  ticketClasses = tour.ticketClasses,
  bookingCard,
  rezervasyonHref,
  locale = 'tr',
  highDemand = false,
}: TourBookingSidebarProps) {
  const [isBookingOpen, setIsBookingOpen] = useState(false)
  /** Özel tur: kartlarda kişi başı yerine grup fiyatı; tekne seçimi varsa en ucuz teknenin fiyatı. */
  const groupPrice = privateTourStartingPrice(tour)
  const groupPriceFrom = privateTourHasPriceRange(tour)

  useEffect(() => {
    const handleOpen = () => setIsBookingOpen(true)
    window.addEventListener(BOOKING_MODAL_OPEN_EVENT, handleOpen)
    return () => window.removeEventListener(BOOKING_MODAL_OPEN_EVENT, handleOpen)
  }, [])

  return (
    <>
      <aside className="hidden lg:block lg:flex-shrink-0 lg:w-[360px]">
        <StickyBookingCard
          tourSlug={tour.slug}
          rezervasyonHref={rezervasyonHref}
          ticketClasses={ticketClasses}
          bookingCard={bookingCard}
          deposit={tour.deposit}
          groupPrice={groupPrice}
          groupPriceFrom={groupPriceFrom}
          onRezervasyonClick={() => setIsBookingOpen(true)}
          locale={locale}
          highDemand={highDemand}
          nextTour={
            <NextTourDate
              tourId={tour._id ?? tour.slug}
              availability={tour.availability}
              classKeys={(tour.ticketClasses ?? []).map((c) => c.key)}
              startTime={tour.quickFacts?.startTime}
              locale={locale}
            />
          }
        />
      </aside>
      <MobileStickyBookingBar
        ticketClasses={ticketClasses}
        bookingCard={bookingCard}
        deposit={tour.deposit}
        groupPrice={groupPrice}
        groupPriceFrom={groupPriceFrom}
        onReserve={() => setIsBookingOpen(true)}
        isModalOpen={isBookingOpen}
        locale={locale}
      />
      <BookingWizardModal
        open={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        tourSlug={tour.slug}
        initialTourData={tour}
        locale={locale}
      />
    </>
  )
}
