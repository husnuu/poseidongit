'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import FirstClassSeatSelector from '@/components/booking/FirstClassSeatSelector'
import type { CalendarDayAvailability } from '@/app/api/availability/calendar/route'
import type { TourCalendarDay } from '@/app/api/availability/tour-calendar/route'
import styles from '@/components/booking/booking.module.css'
import { getEarliestBookableDateStr } from '@/lib/booking/bookingWindow'
import { getBookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import type { SiteLocale } from '@/lib/i18n/config'
import { formatTicketDate } from '@/lib/voucher/formatTicketDate'
import ticket from './Ticket.module.css'

interface ChangeDateInlineProps {
  bookingId: string
  email: string
  tourId: string
  classId: string
  className: string
  currentDate: string
  currentFirstClassLocas: string[]
  totalPax: number
  refundStatus: string | null
  locale: SiteLocale
  onSuccess: (newDate: string, newFirstClassLocas?: string[]) => void
  onCancel: () => void
}

export default function ChangeDateInline({
  bookingId,
  email,
  tourId,
  classId,
  className,
  currentDate,
  currentFirstClassLocas,
  totalPax,
  refundStatus,
  locale,
  onSuccess,
  onCancel,
}: ChangeDateInlineProps) {
  const locaUi = getBookingWizardUi(locale).firstClassLoca
  const minBookableStr = useMemo(() => getEarliestBookableDateStr(), [])
  const isFirstClass = classId.toLowerCase().includes('first') || className.toLowerCase().includes('first')
  const requiredLocas = isFirstClass ? Math.ceil(totalPax / 2) : 0
  const blocked = !!refundStatus && refundStatus !== 'request_rejected' && refundStatus !== 'refund_failed'

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(blocked ? 'İade talebiniz veya iade süreciniz devam ettiği için tarih değiştirilemez.' : null)
  const [calendarMonth, setCalendarMonth] = useState(() => currentDate.slice(0, 7) || new Date().toISOString().slice(0, 7))
  const [calendarLoading, setCalendarLoading] = useState(false)
  const [selectedNewDate, setSelectedNewDate] = useState<string | null>(null)
  const [selectedLocas, setSelectedLocas] = useState<string[]>([])

  // First Class: loca bazlı müsaitlik (mevcut akış).
  const [firstClassDays, setFirstClassDays] = useState<CalendarDayAvailability[]>([])
  // Diğer sınıflar: genel kişi kontenjanı bazlı müsaitlik.
  const [generalDays, setGeneralDays] = useState<TourCalendarDay[]>([])

  useEffect(() => {
    if (!tourId || !calendarMonth) return
    setCalendarLoading(true)
    const url = isFirstClass
      ? `/api/availability/calendar?tourId=${encodeURIComponent(tourId)}&month=${encodeURIComponent(calendarMonth)}&excludeBookingId=${encodeURIComponent(bookingId)}`
      : `/api/availability/tour-calendar?tourId=${encodeURIComponent(tourId)}&month=${encodeURIComponent(calendarMonth)}&classId=${encodeURIComponent(classId)}&excludeBookingId=${encodeURIComponent(bookingId)}`
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (isFirstClass) setFirstClassDays(Array.isArray(data.days) ? data.days : [])
        else setGeneralDays(Array.isArray(data.days) ? data.days : [])
      })
      .catch(() => {
        if (isFirstClass) setFirstClassDays([])
        else setGeneralDays([])
      })
      .finally(() => setCalendarLoading(false))
  }, [isFirstClass, tourId, calendarMonth, bookingId, classId])

  useEffect(() => {
    if (!isFirstClass || !selectedNewDate) return
    if (selectedNewDate === currentDate.slice(0, 10)) {
      setSelectedLocas(currentFirstClassLocas.map((x) => x.trim().toUpperCase()))
    } else {
      setSelectedLocas([])
    }
  }, [selectedNewDate, isFirstClass, currentDate, currentFirstClassLocas])

  const shiftMonth = (by: number) => {
    const [y, m] = calendarMonth.split('-').map(Number)
    const d = new Date(y, m - 1 + by, 1)
    setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  const handleSubmit = async () => {
    const dateToUse = selectedNewDate
    if (!dateToUse || !/^\d{4}-\d{2}-\d{2}$/.test(dateToUse)) {
      setError('Geçerli bir tarih seçin.')
      return
    }
    if (isFirstClass && requiredLocas > 0 && selectedLocas.length !== requiredLocas) {
      setError(`First Class için ${requiredLocas} loca seçin (${totalPax} kişi).`)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const body: { bookingId: string; email: string; newDate: string; firstClassLocas?: string[] } = {
        bookingId,
        email,
        newDate: dateToUse,
      }
      if (isFirstClass && requiredLocas > 0) {
        body.firstClassLocas = selectedLocas.map((id) => id.trim().toUpperCase())
      }
      const res = await fetch('/api/booking/change-date', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Tarih güncellenemedi.')
        return
      }
      const newLocas = Array.isArray(data.firstClassLocas)
        ? (data.firstClassLocas as string[]).map((x) => x.trim().toUpperCase())
        : isFirstClass && requiredLocas > 0
          ? selectedLocas.map((id) => id.trim().toUpperCase())
          : undefined
      onSuccess(dateToUse, newLocas)
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={ticket.panel}>
      <div className={ticket.panelHead}>
        <p className={ticket.panelTitle}>Yeni tarihinizi seçin</p>
        <button type="button" onClick={onCancel} className={ticket.link}>
          Vazgeç
        </button>
      </div>

      <p className={ticket.small} style={{ marginTop: 6 }}>
        {isFirstClass
          ? 'Takvimde o gün müsait olan loca sayısı yazar. Yalnızca locanızı değiştirmek için mevcut tarihinizi seçin.'
          : 'Takvimde o gün kalan yer sayısı yazar.'}
      </p>

      <div className={ticket.calendar}>
        <div className={ticket.calendarHead}>
          <button type="button" onClick={() => shiftMonth(-1)} disabled={blocked} aria-label="Önceki ay" className={ticket.iconButton}>
            <ChevronLeft size={22} strokeWidth={1.75} aria-hidden />
          </button>
          <span>{new Date(calendarMonth + '-01').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</span>
          <button type="button" onClick={() => shiftMonth(1)} disabled={blocked} aria-label="Sonraki ay" className={ticket.iconButton}>
            <ChevronRight size={22} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        {calendarLoading ? (
          <p className={ticket.small} style={{ padding: '32px 0', textAlign: 'center' }}>
            Yükleniyor…
          </p>
        ) : (
          <div className={styles.calendarWrap}>
            <div className={styles.calendarGrid}>
              {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((w) => (
                <div key={w} className={styles.weekday}>{w}</div>
              ))}
              {(() => {
                const [y, m] = calendarMonth.split('-').map(Number)
                const firstDay = new Date(y, m - 1, 1)
                const lastDay = new Date(y, m, 0)
                const gridStart = (firstDay.getDay() + 6) % 7
                const pads = Array.from({ length: gridStart }, (_, i) => <div key={`pad-${i}`} />)
                const dayCells = []

                if (isFirstClass) {
                  const dayMap = Object.fromEntries(firstClassDays.map((d) => [d.date, d]))
                  for (let day = 1; day <= lastDay.getDate(); day++) {
                    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                    const info = dayMap[dateStr]
                    const isPast = dateStr < minBookableStr
                    const locasFree =
                      info && typeof info.firstRemainingLocas === 'number'
                        ? info.firstRemainingLocas
                        : info
                          ? Math.min(10, Math.max(0, Math.ceil((info.firstRemaining ?? 0) / 2)))
                          : 0
                    const isOwnTourDate = dateStr === currentDate.slice(0, 10)
                    const locaSlotsOk = isOwnTourDate || (requiredLocas > 0 ? locasFree >= requiredLocas : locasFree > 0)
                    const hasCapacity = info && info.firstRemaining > 0 && locaSlotsOk
                    const available = !isPast && hasCapacity
                    const selected = selectedNewDate === dateStr
                    dayCells.push(
                      <button
                        key={dateStr}
                        type="button"
                        className={`${styles.dayCell} ${selected ? styles.dayCellSelected : ''} ${!available || blocked ? styles.dayCellDisabled : ''}`}
                        onClick={() => available && !blocked && setSelectedNewDate(dateStr)}
                        disabled={!available || blocked}
                      >
                        <span className={styles.dayNum}>{day}</span>
                        {info && !isPast && <span className={styles.dayPrice}>{locasFree} loca</span>}
                      </button>
                    )
                  }
                } else {
                  const dayMap = Object.fromEntries(generalDays.map((d) => [d.date, d]))
                  for (let day = 1; day <= lastDay.getDate(); day++) {
                    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                    const info = dayMap[dateStr]
                    const isPast = dateStr < minBookableStr
                    const isOwnTourDate = dateStr === currentDate.slice(0, 10)
                    const available = !isPast && (isOwnTourDate || !!info?.available)
                    const selected = selectedNewDate === dateStr
                    dayCells.push(
                      <button
                        key={dateStr}
                        type="button"
                        className={`${styles.dayCell} ${selected ? styles.dayCellSelected : ''} ${!available || blocked ? styles.dayCellDisabled : ''}`}
                        onClick={() => available && !blocked && setSelectedNewDate(dateStr)}
                        disabled={!available || blocked}
                      >
                        <span className={styles.dayNum}>{day}</span>
                        {info && !isPast && !isOwnTourDate && (
                          <span className={styles.dayPrice}>{info.remaining} yer</span>
                        )}
                      </button>
                    )
                  }
                }
                return [...pads, ...dayCells]
              })()}
            </div>
          </div>
        )}
      </div>

      {isFirstClass && selectedNewDate && (
        <div className={`mt-4 ${blocked ? 'pointer-events-none opacity-55' : ''}`}>
          <p className={ticket.panelTitle} style={{ marginBottom: 8 }}>
            {formatTicketDate(selectedNewDate)} için {requiredLocas} loca seçin
          </p>
          <FirstClassSeatSelector
            selectedLocaIds={selectedLocas}
            reservedLocaIds={firstClassDays.find((d) => d.date === selectedNewDate)?.firstClassLocasReserved ?? []}
            currentBookingLocaIds={
              selectedNewDate === currentDate.slice(0, 10)
                ? currentFirstClassLocas.map((x) => x.trim().toUpperCase())
                : []
            }
            requiredCount={requiredLocas}
            onToggle={(id) =>
              setSelectedLocas((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < requiredLocas ? [...prev, id] : prev
              )
            }
            onReplace={(removeId, addId) =>
              setSelectedLocas((prev) => prev.filter((x) => x !== removeId).concat(addId))
            }
            locaUi={locaUi}
          />
        </div>
      )}

      {error && (
        <p className={ticket.error} role="alert">
          {error}
        </p>
      )}

      <div className={ticket.buttons}>
        <button type="button" onClick={handleSubmit} disabled={blocked || loading || !selectedNewDate} className={ticket.button}>
          {loading ? 'Güncelleniyor…' : 'Tarihi güncelle'}
        </button>
      </div>
    </div>
  )
}
