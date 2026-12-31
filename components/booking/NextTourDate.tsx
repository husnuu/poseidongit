'use client'

import { useEffect, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import type { SiteLocale } from '@/lib/i18n/config'
import { getClassStatusForDate, isDateAvailable } from '@/lib/sanity/bookingPricing'
import type { AvailabilityConfig } from '@/lib/sanity/bookingTypes'
import styles from '@/components/StickyBookingCard.module.css'

const LABEL: Record<SiteLocale, string> = { tr: 'En yakın tur:', en: 'Next tour:', de: 'Nächste Tour:', ru: 'Ближайший тур:' }
const DATE_LOCALE: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

const SEARCH_DAYS = 400
/** Bu kadar gün içindeki tarihlerde doluluk da sorulur; uzak tarihler için istek atılmaz. */
const CHECK_CAPACITY_WITHIN_DAYS = 21
/** O günün satışı en geç bu saatte kapanır (bkz. lib/availabilityCapacity.ts). */
const SAME_DAY_CUTOFF = '11:00'

/** Türkiye saatiyle bugün ve saat ("2027-04-01", "09:30"). */
function istanbulNow(): { date: string; time: string } {
  const [date, time] = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).split(' ')
  return { date, time: time.slice(0, 5) }
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

async function isSoldOut(tourId: string, date: string, classKeys: string[]): Promise<boolean> {
  try {
    const res = await fetch(`/api/availability?tourId=${encodeURIComponent(tourId)}&date=${date}`)
    if (!res.ok) return false
    const data = (await res.json()) as { classes?: Record<string, { remaining?: number }> }
    // Yalnızca turun sattığı sınıflar: yanıtta her zaman üç sınıf da gelir.
    const sold = classKeys.map((k) => data.classes?.[k]).filter((c) => c != null)
    return sold.length > 0 && sold.every((c) => (c.remaining ?? 0) <= 0)
  } catch {
    return false
  }
}

type NextTourDateProps = {
  tourId?: string
  availability?: AvailabilityConfig | null
  /** Turun bilet sınıfları; boşsa (özel tur) doluluk sorulmaz. */
  classKeys: string[]
  startTime?: string | null
  locale: SiteLocale
}

/** Rezervasyon kartındaki "En yakın tur": takvimde açık ilk gün. Sayfa önbellekli olduğu için tarayıcıda hesaplanır. */
export default function NextTourDate({ tourId, availability, classKeys, startTime, locale }: NextTourDateProps) {
  const [date, setDate] = useState<string | null>(null)
  const time = /^\d{1,2}:\d{2}$/.test(startTime?.trim() ?? '') ? startTime!.trim().padStart(5, '0') : null

  const classList = classKeys.join(',')

  useEffect(() => {
    // Takvim tanımlı değilse "her gün açık" sayılır; bu durumda kesin tarih yazmak yanıltıcı olur.
    if (!availability?.enabled) return
    let cancelled = false
    const now = istanbulNow()
    const closesAt = time && time < SAME_DAY_CUTOFF ? time : SAME_DAY_CUTOFF
    const first = time && now.time < closesAt ? 0 : 1
    const keys = classList ? classList.split(',') : []

    const find = async () => {
      for (let i = first; i <= SEARCH_DAYS; i++) {
        const day = addDays(now.date, i)
        if (!isDateAvailable({ availability }, day)) continue
        const open = keys.filter((k) => {
          const status = getClassStatusForDate({ availability }, day, k)
          return status !== 'full' && status !== 'closed'
        })
        if (keys.length && !open.length) continue
        if (tourId && open.length && i <= CHECK_CAPACITY_WITHIN_DAYS) {
          if (await isSoldOut(tourId, day, open)) continue
        }
        if (!cancelled) setDate(day)
        return
      }
    }
    void find()
    return () => {
      cancelled = true
    }
  }, [availability, tourId, time, classList])

  if (!date) return null
  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString(DATE_LOCALE[locale], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

  return (
    <p className={styles.nextTour}>
      <CalendarClock aria-hidden strokeWidth={1.75} />
      <span>
        {LABEL[locale]}{' '}
        <strong>
          {label}
          {time ? `, ${time}` : ''}
        </strong>
      </span>
    </p>
  )
}
