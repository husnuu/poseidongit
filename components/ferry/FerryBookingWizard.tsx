'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { X, Minus, Plus, ChevronLeft, ChevronRight, Check, Calendar as CalendarIcon } from 'lucide-react'
import PhoneField from '@/components/ui/PhoneField'
import NationalitySelect from './NationalitySelect'
import type { SiteLocale } from '@/lib/i18n/config'
import { getNationalityLabel } from './nationalityOptions'
import {
  adultFromFare,
  fareForTier,
  vehicleFare,
  vesselAgeTiers,
  FERRY_VEHICLE_LABELS,
  FERRY_VESSEL_KIND_LABELS,
  type FerryAgeTier,
  type FerryTripType,
  type FerryDirection,
  type FerryVehicleKey,
  type FerryVessel,
} from './ferryTypes'
import styles from './FerryBookingWizard.module.css'

interface FerryBookingWizardProps {
  open: boolean
  onClose: () => void
  ferryTitle: string
  departurePort: string
  arrivalPort: string
  currency: string
  ageTiers: FerryAgeTier[]
  /** Hatta birden fazla tekne varsa müşteri seçer; fiyatlar seçilen tekneden gelir. */
  vessels?: FerryVessel[] | null
  importantNotes: string[]
  /** "Bilmeniz Gerekenler" gibi CMS başlığı — verilmezse yerelleştirilmiş varsayılana düşer. */
  notesTitle?: string
  /** Referans siteki gibi biletin altında "Ayrıca o gün nakit ödenir" notu (Sanity: cashNote). */
  cashNote?: string | null
  /** Liman vergisi vb. ek ücretler (Sanity: extraFees). */
  extraFees?: { label?: string | null; amount?: string | null }[] | null
  waBaseHref: string | null
  locale: SiteLocale
  numberLocale: string
}

const NOTES_TITLE_FALLBACK: Record<SiteLocale, string> = {
  tr: 'Bilmeniz Gerekenler',
  en: 'Good to Know',
  de: 'Gut zu wissen',
  ru: 'Полезно знать',
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
]
const CURRENT_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: 100 }, (_, i) => CURRENT_YEAR - i)

const STEP_LABELS: Record<SiteLocale, string[]> = {
  tr: ['Sefer', 'Bilgileriniz', 'Kontrol et ve öde'],
  en: ['Trip', 'Your Details', 'Review & Pay'],
  de: ['Reise', 'Ihre Daten', 'Prüfen & Zahlen'],
  ru: ['Поездка', 'Ваши данные', 'Проверка и оплата'],
}

const TRIP_TYPE_LABELS: Record<SiteLocale, Record<FerryTripType, string>> = {
  tr: { oneway: 'Tek Yön', sameday: 'Aynı Gün Gidiş-Dönüş', diffday: 'Farklı Gün Gidiş-Dönüş' },
  en: { oneway: 'One Way', sameday: 'Same-Day Round Trip', diffday: 'Different-Day Round Trip' },
  de: { oneway: 'Einfache Fahrt', sameday: 'Hin- und Rückfahrt (gleicher Tag)', diffday: 'Hin- und Rückfahrt (anderer Tag)' },
  ru: { oneway: 'В одну сторону', sameday: 'Туда и обратно в тот же день', diffday: 'Туда и обратно в разные дни' },
}

const DATE_PLACEHOLDER: Record<SiteLocale, string> = {
  tr: 'Tarih seçin',
  en: 'Select date',
  de: 'Datum wählen',
  ru: 'Выберите дату',
}

const SAME_DAY_RETURN_HINT: Record<SiteLocale, string> = {
  tr: 'Gidiş ile aynı gün',
  en: 'Same day as departure',
  de: 'Am selben Tag wie die Hinfahrt',
  ru: 'В тот же день, что и отправление',
}

const VESSEL_TITLE: Record<SiteLocale, string> = { tr: 'Tekne', en: 'Vessel', de: 'Schiff', ru: 'Судно' }
const VEHICLE_TITLE: Record<SiteLocale, string> = {
  tr: 'Araç (isteğe bağlı)',
  en: 'Vehicle (optional)',
  de: 'Fahrzeug (optional)',
  ru: 'Транспорт (по желанию)',
}
const PER_VEHICLE: Record<SiteLocale, string> = { tr: 'araç başı', en: 'per vehicle', de: 'pro Fahrzeug', ru: 'за транспорт' }
const ADULT_FROM: Record<SiteLocale, string> = { tr: 'Yetişkin', en: 'Adult', de: 'Erwachsener', ru: 'Взрослый' }
const VEHICLE_KEYS: FerryVehicleKey[] = ['car', 'motorbike']

/** WhatsApp mesajı ekibe gider — her dilde Türkçe. */
function vesselLabelTr(v: FerryVessel): string {
  return `${v.name}${v.kind ? ` (${FERRY_VESSEL_KIND_LABELS.tr[v.kind]})` : ''}`
}

function adultFareFor(v: FerryVessel, tripType: FerryTripType): number {
  if (tripType === 'oneway') return v.fares.oneWay.adult
  return tripType === 'sameday' ? v.fares.sameDay.adult : v.fares.roundTrip.adult
}

const DEPARTURE_LABEL: Record<SiteLocale, string> = { tr: 'Gidiş', en: 'Departure', de: 'Hinfahrt', ru: 'Отправление' }
const RETURN_LABEL: Record<SiteLocale, string> = { tr: 'Dönüş', en: 'Return', de: 'Rückfahrt', ru: 'Возвращение' }

/** Rezervasyon penceresinde müşterinin gördüğü metinler. (Ekibe giden WhatsApp
    mesajı bilerek her dilde Türkçe kalır — bkz. buildWhatsAppMessage.) */
type WizardUi = {
  close: string
  selectMonth: string
  selectYear: string
  prevMonth: string
  nextMonth: string
  pickDeparture: string
  pickReturn: string
  pickPassengers: string
  continue: string
  tripType: string
  date: string
  perPerson: string
  tearHere: string
  totalToday: string
  ticketType: string
  passengers: string
  ageRange: (min: number, max: number | null) => string
  decrease: (label: string) => string
  increase: (label: string) => string
  ticketSummary: string
  contactTitle: string
  firstName: string
  lastName: string
  email: string
  phone: string
  passengerInfo: string
  passengerN: (n: number) => string
  primarySameAsContact: string
  notMe: string
  birthDate: string
  day: string
  month: string
  year: string
  payment: string
  sendWhatsapp: string
  finalNote: (sendLabel: string) => string
  total: string
  back: string
  toPayment: string
}

const WIZARD_UI: Record<SiteLocale, WizardUi> = {
  tr: {
    close: 'Kapat',
    selectMonth: 'Ay seç',
    selectYear: 'Yıl seç',
    prevMonth: 'Önceki ay',
    nextMonth: 'Sonraki ay',
    pickDeparture: 'Gidiş tarihi seçin',
    pickReturn: 'Dönüş tarihi seçin',
    pickPassengers: 'Yolcu seçin',
    continue: 'Devam Et',
    tripType: 'Sefer tipi',
    date: 'Tarih',
    perPerson: 'kişi',
    tearHere: 'Buradan yırtın',
    totalToday: 'Bugün ödenecek toplam',
    ticketType: 'Bilet tipi',
    passengers: 'Yolcular',
    ageRange: (min, max) => (max != null ? `${min}-${max} yaş` : `${min}+ yaş`),
    decrease: (label) => `${label} azalt`,
    increase: (label) => `${label} artır`,
    ticketSummary: 'Bilet Özeti',
    contactTitle: 'İletişim bilgileriniz',
    firstName: 'Ad',
    lastName: 'Soyad',
    email: 'E-posta Adresiniz',
    phone: 'Telefon Numarası',
    passengerInfo: 'Yolcu bilgileri',
    passengerN: (n) => `Yolcu ${n}`,
    primarySameAsContact: 'Ana yolcu — iletişim bilgilerinizle aynı',
    notMe: 'Bu yolcu ben değilim',
    birthDate: 'Doğum tarihi',
    day: 'Gün',
    month: 'Ay',
    year: 'Yıl',
    payment: 'Ödeme',
    sendWhatsapp: "WhatsApp'tan Gönder",
    finalNote: (send) =>
      `Bu bir ön rezervasyon talebidir. "${send}"e bastığınızda talebiniz ekibimize iletilir, ödeme ve kesin onay WhatsApp üzerinden tamamlanır.`,
    total: 'Toplam Ücret',
    back: 'Geri',
    toPayment: 'Ödemeye Geç',
  },
  en: {
    close: 'Close',
    selectMonth: 'Select month',
    selectYear: 'Select year',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    pickDeparture: 'Select a departure date',
    pickReturn: 'Select a return date',
    pickPassengers: 'Add passengers',
    continue: 'Continue',
    tripType: 'Trip type',
    date: 'Date',
    perPerson: 'person',
    tearHere: 'Tear here',
    totalToday: 'Total due today',
    ticketType: 'Ticket type',
    passengers: 'Passengers',
    ageRange: (min, max) => (max != null ? `ages ${min}-${max}` : `ages ${min}+`),
    decrease: (label) => `Fewer: ${label}`,
    increase: (label) => `More: ${label}`,
    ticketSummary: 'Ticket summary',
    contactTitle: 'Your contact details',
    firstName: 'First name',
    lastName: 'Last name',
    email: 'Email address',
    phone: 'Phone number',
    passengerInfo: 'Passenger details',
    passengerN: (n) => `Passenger ${n}`,
    primarySameAsContact: 'Lead passenger — same as your contact details',
    notMe: 'This passenger is not me',
    birthDate: 'Date of birth',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    payment: 'Payment',
    sendWhatsapp: 'Send via WhatsApp',
    finalNote: (send) =>
      `This is a booking request. When you tap "${send}", your request goes to our team; payment and final confirmation are completed on WhatsApp.`,
    total: 'Total',
    back: 'Back',
    toPayment: 'Continue to payment',
  },
  de: {
    close: 'Schließen',
    selectMonth: 'Monat wählen',
    selectYear: 'Jahr wählen',
    prevMonth: 'Vorheriger Monat',
    nextMonth: 'Nächster Monat',
    pickDeparture: 'Hinfahrtsdatum wählen',
    pickReturn: 'Rückfahrtsdatum wählen',
    pickPassengers: 'Passagiere wählen',
    continue: 'Weiter',
    tripType: 'Fahrtart',
    date: 'Datum',
    perPerson: 'Person',
    tearHere: 'Hier abtrennen',
    totalToday: 'Heute zu zahlen',
    ticketType: 'Ticketart',
    passengers: 'Passagiere',
    ageRange: (min, max) => (max != null ? `${min}–${max} Jahre` : `ab ${min} Jahren`),
    decrease: (label) => `${label} weniger`,
    increase: (label) => `${label} mehr`,
    ticketSummary: 'Ticketübersicht',
    contactTitle: 'Ihre Kontaktdaten',
    firstName: 'Vorname',
    lastName: 'Nachname',
    email: 'E-Mail-Adresse',
    phone: 'Telefonnummer',
    passengerInfo: 'Angaben zu den Passagieren',
    passengerN: (n) => `Passagier ${n}`,
    primarySameAsContact: 'Hauptpassagier – wie Ihre Kontaktdaten',
    notMe: 'Dieser Passagier bin nicht ich',
    birthDate: 'Geburtsdatum',
    day: 'Tag',
    month: 'Monat',
    year: 'Jahr',
    payment: 'Zahlung',
    sendWhatsapp: 'Per WhatsApp senden',
    finalNote: (send) =>
      `Dies ist eine Buchungsanfrage. Wenn Sie auf „${send}“ tippen, geht Ihre Anfrage an unser Team; Zahlung und endgültige Bestätigung erfolgen über WhatsApp.`,
    total: 'Gesamtpreis',
    back: 'Zurück',
    toPayment: 'Weiter zur Zahlung',
  },
  ru: {
    close: 'Закрыть',
    selectMonth: 'Выбрать месяц',
    selectYear: 'Выбрать год',
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    pickDeparture: 'Выберите дату отправления',
    pickReturn: 'Выберите дату возвращения',
    pickPassengers: 'Выберите пассажиров',
    continue: 'Продолжить',
    tripType: 'Тип поездки',
    date: 'Дата',
    perPerson: 'чел.',
    tearHere: 'Линия отрыва',
    totalToday: 'Итого к оплате сегодня',
    ticketType: 'Тип билета',
    passengers: 'Пассажиры',
    ageRange: (min, max) => (max != null ? `${min}–${max} лет` : `от ${min} лет`),
    decrease: (label) => `${label}: меньше`,
    increase: (label) => `${label}: больше`,
    ticketSummary: 'Сводка по билету',
    contactTitle: 'Ваши контактные данные',
    firstName: 'Имя',
    lastName: 'Фамилия',
    email: 'Электронная почта',
    phone: 'Номер телефона',
    passengerInfo: 'Данные пассажиров',
    passengerN: (n) => `Пассажир ${n}`,
    primarySameAsContact: 'Основной пассажир — совпадает с контактными данными',
    notMe: 'Этот пассажир — не я',
    birthDate: 'Дата рождения',
    day: 'День',
    month: 'Месяц',
    year: 'Год',
    payment: 'Оплата',
    sendWhatsapp: 'Отправить в WhatsApp',
    finalNote: (send) =>
      `Это запрос на бронирование. После нажатия «${send}» запрос уйдёт нашей команде, а оплата и окончательное подтверждение пройдут в WhatsApp.`,
    total: 'Итого',
    back: 'Назад',
    toPayment: 'Перейти к оплате',
  },
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatMoney(n: number, currency: string, numberLocale: string): string {
  return `${n.toLocaleString(numberLocale)} ${currency}`
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`
}

function parseIsoParts(iso: string): { y: number; m: number; d: number } | null {
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return null
  return { y, m, d }
}

const DATE_LOCALE_MAP: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', ru: 'ru-RU' }
const WEEKDAYS_MAP: Record<SiteLocale, string[]> = {
  tr: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
}

function formatDateDisplay(iso: string, locale: SiteLocale): string {
  const p = parseIsoParts(iso)
  if (!p) return ''
  const d = new Date(p.y, p.m - 1, p.d)
  return d.toLocaleDateString(DATE_LOCALE_MAP[locale] ?? DATE_LOCALE_MAP.tr, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** "Pazartesi, 28 Eylül 2026" — tur rezervasyon biletimizdeki (ReservationTicket) format ile aynı. */
function formatDateDisplayLong(iso: string, locale: SiteLocale): string {
  const p = parseIsoParts(iso)
  if (!p) return ''
  const localeTag = DATE_LOCALE_MAP[locale] ?? DATE_LOCALE_MAP.tr
  const d = new Date(p.y, p.m - 1, p.d)
  const weekday = d.toLocaleDateString(localeTag, { weekday: 'long' })
  const dayMonthYear = d.toLocaleDateString(localeTag, { day: 'numeric', month: 'long', year: 'numeric' })
  const weekdayCap = weekday.charAt(0).toLocaleUpperCase(localeTag) + weekday.slice(1)
  return `${weekdayCap}, ${dayMonthYear}`
}

interface PassengerInfo {
  firstName: string
  lastName: string
  birthDay: string
  birthMonth: string
  birthYear: string
  nationality: string
}

function emptyPassenger(): PassengerInfo {
  return { firstName: '', lastName: '', birthDay: '', birthMonth: '', birthYear: '', nationality: 'TR' }
}

const MONTH_NAMES_MAP: Record<SiteLocale, string[]> = {
  tr: MONTHS_TR,
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
}

interface MiniCalendarProps {
  label: string
  value: string
  onChange: (iso: string) => void
  minIso: string
  locale: SiteLocale
}

/** Referans sitedeki takvim ile birebir: tarih seçilince tek satıra kapanır (tekrar tıklanınca açılır),
    "Ay › Yıl ›" etiketleri tıklanabilir (gizli native select), ayrıca yuvarlak ‹ › ok butonları. */
function MiniCalendar({ label, value, onChange, minIso, locale }: MiniCalendarProps) {
  const minParts = parseIsoParts(minIso) ?? parseIsoParts(todayIso())!
  const initial = parseIsoParts(value) ?? minParts
  const [viewYear, setViewYear] = useState(initial.y)
  const [viewMonth, setViewMonth] = useState(initial.m)
  // Referans site ile birebir: takvim başta her zaman kapalı — önce ikon + etiketli
  // bir "buton" gösterilir, tıklanınca takvim açılır (tarih seçiliyken de aynı buton,
  // sadece içeriği seçilen tarihe döner).
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const p = parseIsoParts(value)
    if (p) {
      setViewYear(p.y)
      setViewMonth(p.m)
    }
  }, [value])

  const monthNames = MONTH_NAMES_MAP[locale] ?? MONTH_NAMES_MAP.tr
  const calUi = WIZARD_UI[locale] ?? WIZARD_UI.tr
  const monthOptions = useMemo(() => {
    const startMonth = viewYear === minParts.y ? minParts.m : 1
    return Array.from({ length: 12 - startMonth + 1 }, (_, i) => startMonth + i)
  }, [viewYear, minParts.y, minParts.m])
  const yearOptions = [minParts.y, minParts.y + 1, minParts.y + 2]

  const weekdays = WEEKDAYS_MAP[locale] ?? WEEKDAYS_MAP.tr
  const firstDayOfMonth = new Date(viewYear, viewMonth - 1, 1)
  const gridStart = (firstDayOfMonth.getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate()
  const isAtMinMonth = viewYear === minParts.y && viewMonth === minParts.m

  const goPrev = () => {
    if (viewMonth === 1) {
      setViewMonth(12)
      setViewYear((y) => y - 1)
    } else setViewMonth((m) => m - 1)
  }
  const goNext = () => {
    if (viewMonth === 12) {
      setViewMonth(1)
      setViewYear((y) => y + 1)
    } else setViewMonth((m) => m + 1)
  }

  if (!expanded) {
    return (
      <div className={styles.calendarSection}>
        <button type="button" className={styles.dateTrigger} onClick={() => setExpanded(true)}>
          <span className={styles.dateTriggerIcon}>
            <CalendarIcon size={18} strokeWidth={2} aria-hidden />
          </span>
          <span className={styles.dateTriggerText}>
            {label && <span className={styles.dateTriggerLabel}>{label}</span>}
            <span className={value ? styles.dateTriggerValue : `${styles.dateTriggerValue} ${styles.dateTriggerPlaceholder}`}>
              {value ? formatDateDisplayLong(value, locale) : DATE_PLACEHOLDER[locale] ?? DATE_PLACEHOLDER.tr}
            </span>
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className={styles.calendarSection}>
      {label && <span className={styles.calendarLabel}>{label}</span>}
      <div className={styles.calendarMonthHeader}>
        <div className={styles.calendarMonthYearLabels}>
          <div className={styles.calendarMonthYearWrap}>
            <select
              className={styles.calendarMonthYearSelect}
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              aria-label={calUi.selectMonth}
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {monthNames[m - 1]}
                </option>
              ))}
            </select>
            <span className={styles.calendarMonthYearItem} aria-hidden>
              {monthNames[viewMonth - 1]}
              <ChevronRight width={14} height={14} aria-hidden />
            </span>
          </div>
          <div className={styles.calendarMonthYearWrap}>
            <select
              className={styles.calendarMonthYearSelect}
              value={viewYear}
              onChange={(e) => {
                const y = Number(e.target.value)
                setViewYear(y)
                if (y === minParts.y && viewMonth < minParts.m) setViewMonth(minParts.m)
              }}
              aria-label={calUi.selectYear}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <span className={styles.calendarMonthYearItem} aria-hidden>
              {viewYear}
              <ChevronRight width={14} height={14} aria-hidden />
            </span>
          </div>
        </div>
        <div className={styles.calendarNavBtnGroup}>
          <button
            type="button"
            className={styles.calendarNavBtn}
            aria-label={calUi.prevMonth}
            disabled={isAtMinMonth}
            onClick={goPrev}
          >
            <ChevronLeft size={17} strokeWidth={2} aria-hidden />
          </button>
          <button type="button" className={styles.calendarNavBtn} aria-label={calUi.nextMonth} onClick={goNext}>
            <ChevronRight size={17} strokeWidth={2} aria-hidden />
          </button>
        </div>
      </div>
      <div className={styles.calendarGrid}>
        {weekdays.map((wd) => (
          <div key={wd} className={styles.weekday} aria-hidden>
            {wd}
          </div>
        ))}
        {Array.from({ length: gridStart }, (_, i) => (
          <div key={`empty-${i}`} aria-hidden />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
          const iso = toIso(viewYear, viewMonth, dayNum)
          const disabled = iso < minIso
          const selected = value === iso
          return (
            <button
              key={iso}
              type="button"
              className={`${styles.dayCell} ${selected ? styles.dayCellSelected : ''} ${disabled ? styles.dayCellDisabled : ''}`}
              disabled={disabled}
              onClick={() => {
                onChange(iso)
                setExpanded(false)
              }}
            >
              <span className={styles.dayNum}>{dayNum}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function FerryBookingWizard({
  open,
  onClose,
  ferryTitle,
  departurePort,
  arrivalPort,
  currency,
  ageTiers,
  vessels,
  importantNotes,
  notesTitle,
  cashNote,
  extraFees,
  waBaseHref,
  locale,
  numberLocale,
}: FerryBookingWizardProps) {
  const titleId = useId()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [tripType, setTripType] = useState<FerryTripType>('oneway')
  const [direction, setDirection] = useState<FerryDirection>('departure')
  const [departureDate, setDepartureDate] = useState('')
  const [returnDate, setReturnDate] = useState('')
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [vesselId, setVesselId] = useState<string | null>(vessels?.[0]?.id ?? null)
  const [vehicleCounts, setVehicleCounts] = useState<Record<FerryVehicleKey, number>>({ car: 0, motorbike: 0 })
  const selectedVessel = vessels?.find((v) => v.id === vesselId) ?? vessels?.[0] ?? null
  const activeTiers = useMemo(
    () => (selectedVessel ? vesselAgeTiers(selectedVessel, locale) : ageTiers),
    [selectedVessel, locale, ageTiers],
  )

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState<string | undefined>('')

  // Birden fazla yolcu seçilirse hepsi için ayrı bilgi kartı (referans site ile birebir).
  const [passengers, setPassengers] = useState<PassengerInfo[]>([])
  const [primaryIsDifferentPerson, setPrimaryIsDifferentPerson] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  // Modal her açıldığında baştan başla
  useEffect(() => {
    if (open) setStep(1)
  }, [open])

  const stepLabels = STEP_LABELS[locale] ?? STEP_LABELS.tr
  const tripTypeLabels = TRIP_TYPE_LABELS[locale] ?? TRIP_TYPE_LABELS.tr
  const resolvedNotesTitle = notesTitle?.trim() || NOTES_TITLE_FALLBACK[locale] || NOTES_TITLE_FALLBACK.tr
  const ui = WIZARD_UI[locale] ?? WIZARD_UI.tr
  const cashNoteText = cashNote?.trim() || null
  const extraFeeRows = (extraFees ?? []).filter(
    (f): f is { label: string; amount: string } => !!f?.label?.trim() && !!f?.amount?.trim(),
  )

  const totalPassengers = useMemo(
    () => Object.values(counts).reduce((a, b) => a + b, 0),
    [counts],
  )

  const vehicleTotal = useMemo(() => {
    if (!selectedVessel?.vehicleFares) return 0
    return VEHICLE_KEYS.reduce(
      (sum, key) => sum + (vehicleCounts[key] ?? 0) * (vehicleFare(selectedVessel, tripType, key) ?? 0),
      0,
    )
  }, [selectedVessel, vehicleCounts, tripType])

  const totalPrice = useMemo(() => {
    const passengersTotal = activeTiers.reduce((sum, tier) => {
      const c = counts[tier.key] ?? 0
      if (c <= 0) return sum
      return sum + c * fareForTier(tier, tripType, direction)
    }, 0)
    return passengersTotal + vehicleTotal
  }, [activeTiers, counts, tripType, direction, vehicleTotal])

  const fromPrice = useMemo(() => adultFromFare(activeTiers), [activeTiers])

  // Her yaş grubundan seçilen adet kadar "yolcu koltuğu" — her biri kendi bilgi kartını alır.
  const passengerSlots = useMemo(() => {
    const slots: { tierLabel: string }[] = []
    activeTiers.forEach((tier) => {
      const c = counts[tier.key] ?? 0
      for (let i = 0; i < c; i++) slots.push({ tierLabel: tier.label })
    })
    return slots
  }, [activeTiers, counts])

  useEffect(() => {
    setPassengers((prev) => passengerSlots.map((_, i) => prev[i] ?? emptyPassenger()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passengerSlots.length])

  if (!open) return null

  const setCount = (key: string, delta: number) => {
    setCounts((prev) => {
      const next = Math.max(0, (prev[key] ?? 0) + delta)
      return { ...prev, [key]: next }
    })
  }

  const setVehicleCount = (key: FerryVehicleKey, delta: number) => {
    setVehicleCounts((prev) => ({ ...prev, [key]: Math.max(0, (prev[key] ?? 0) + delta) }))
  }

  const selectVessel = (v: FerryVessel) => {
    setVesselId(v.id)
    if (!v.vehicleFares) setVehicleCounts({ car: 0, motorbike: 0 })
  }

  const selectedVehicles = selectedVessel?.vehicleFares
    ? VEHICLE_KEYS.filter((key) => (vehicleCounts[key] ?? 0) > 0).map((key) => ({
        key,
        count: vehicleCounts[key],
        fare: vehicleFare(selectedVessel, tripType, key) ?? 0,
      }))
    : []

  const updatePassenger = (index: number, patch: Partial<PassengerInfo>) => {
    setPassengers((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)))
  }

  const getPassengerName = (index: number): string => {
    if (index === 0 && !primaryIsDifferentPerson) return `${firstName} ${lastName}`.trim()
    const p = passengers[index]
    return p ? `${p.firstName} ${p.lastName}`.trim() : ''
  }

  const step1Valid =
    totalPassengers > 0 &&
    !!departureDate &&
    (tripType !== 'diffday' || (!!returnDate && returnDate >= departureDate))

  // Referans site ile birebir: 1. adımda buton eksik olan şeye göre değişen bir
  // metin gösteriyor ("Gidiş tarihi seçin" vb.) — hepsi tamamlanınca "Devam Et".
  const step1ButtonLabel = !departureDate
    ? ui.pickDeparture
    : tripType === 'diffday' && (!returnDate || returnDate < departureDate)
      ? ui.pickReturn
      : totalPassengers <= 0
        ? ui.pickPassengers
        : ui.continue

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const passengerNamesValid = passengerSlots.every((_, i) => {
    if (i === 0 && !primaryIsDifferentPerson) return true
    const p = passengers[i]
    return !!p && p.firstName.trim().length > 1 && p.lastName.trim().length > 1
  })
  const step2Valid =
    firstName.trim().length > 1 &&
    lastName.trim().length > 1 &&
    emailValid &&
    !!phone &&
    passengerNamesValid

  const routeLine =
    tripType === 'oneway'
      ? direction === 'departure'
        ? `${departurePort} → ${arrivalPort}`
        : `${arrivalPort} → ${departurePort}`
      : `${departurePort} ↔ ${arrivalPort}`

  const buildWhatsAppMessage = (): string => {
    const lines: string[] = []
    lines.push(`Merhaba, ${ferryTitle} için rezervasyon talebim var.`)
    lines.push('')
    lines.push(`Güzergah: ${routeLine}`)
    lines.push(`Sefer tipi: ${tripTypeLabels[tripType]}`)
    if (selectedVessel) lines.push(`Tekne: ${vesselLabelTr(selectedVessel)}`)
    if (tripType === 'diffday') {
      lines.push(`Gidiş tarihi: ${formatDateDisplay(departureDate, locale)}`)
      lines.push(`Dönüş tarihi: ${formatDateDisplay(returnDate, locale)}`)
    } else {
      lines.push(`Tarih: ${formatDateDisplay(departureDate, locale)}`)
    }
    lines.push('')
    lines.push('Yolcular:')
    activeTiers.forEach((tier) => {
      const c = counts[tier.key] ?? 0
      if (c > 0) {
        const fare = fareForTier(tier, tripType, direction)
        lines.push(`- ${tier.label} × ${c} (${formatMoney(fare, currency, numberLocale)} / kişi)`)
      }
    })
    if (selectedVehicles.length > 0) {
      lines.push('')
      lines.push('Araçlar:')
      selectedVehicles.forEach(({ key, count, fare }) => {
        lines.push(`- ${FERRY_VEHICLE_LABELS.tr[key]} × ${count} (${formatMoney(fare, currency, numberLocale)} / araç)`)
      })
    }
    lines.push('')
    lines.push(`Toplam: ${formatMoney(totalPrice, currency, numberLocale)}`)
    lines.push('')
    lines.push(`İletişim — Ad Soyad: ${firstName} ${lastName}`)
    lines.push(`E-posta: ${email}`)
    lines.push(`Telefon: ${phone ?? ''}`)
    lines.push('')
    lines.push('Yolcu Detayları:')
    passengerSlots.forEach((slot, i) => {
      const p = passengers[i]
      const name = getPassengerName(i) || '—'
      const birthdate = p && p.birthDay && p.birthMonth && p.birthYear ? `${p.birthDay}.${p.birthMonth}.${p.birthYear}` : null
      const parts = [name]
      if (birthdate) parts.push(`d.t. ${birthdate}`)
      if (p?.nationality) parts.push(getNationalityLabel(p.nationality, locale))
      lines.push(`${i + 1}. ${slot.tierLabel} — ${parts.join(', ')}`)
    })
    return lines.join('\n')
  }

  const handleSend = () => {
    if (!waBaseHref) return
    const href = `${waBaseHref}?text=${encodeURIComponent(buildWhatsAppMessage())}`
    window.open(href, '_blank', 'noopener,noreferrer')
  }

  // Referans siteki bilet kesiği ile birebir — tur rezervasyon modülümüzdeki
  // ReservationTicket ile aynı teknik (dikey kesik çizgi + "Buradan yırtın" etiketi).
  // Hem 1. adımın altında (canlı özet) hem de 3. (ödeme) adımında kullanılır.
  const ticketSummary = (
    <div className={styles.ticketStackWrap}>
      <div className={styles.ticketStackLayer} aria-hidden />
      <div className={styles.ticketCard}>
        <div className={styles.ticketBodyCell}>
          <div className={styles.ticketBodyBg} aria-hidden />
          <div>
            <div className={styles.ticketStub}>
              <div className={styles.ticketStubLeft}>
                <p className={styles.ticketRouteTitle}>{routeLine}</p>
                <div className={styles.ticketInfoGroup}>
                  <p className={styles.ticketInfoLineBold}>
                    <span className={styles.ticketInfoLabel}>{ui.tripType}:</span> {tripTypeLabels[tripType]}
                  </p>
                  {selectedVessel && (
                    <p className={styles.ticketInfoLine}>
                      <span className={styles.ticketInfoLabel}>{VESSEL_TITLE[locale]}:</span> {selectedVessel.name}
                    </p>
                  )}
                  {tripType === 'diffday' ? (
                    <>
                      <p className={styles.ticketInfoLine}>
                        <span className={styles.ticketInfoLabel}>{DEPARTURE_LABEL[locale]}:</span>{' '}
                        {formatDateDisplay(departureDate, locale)}
                      </p>
                      <p className={styles.ticketInfoLine}>
                        <span className={styles.ticketInfoLabel}>{RETURN_LABEL[locale]}:</span>{' '}
                        {formatDateDisplay(returnDate, locale)}
                      </p>
                    </>
                  ) : (
                    <p className={styles.ticketInfoLine}>
                      <span className={styles.ticketInfoLabel}>{ui.date}:</span> {formatDateDisplay(departureDate, locale)}
                    </p>
                  )}
                  {activeTiers
                    .filter((t) => (counts[t.key] ?? 0) > 0)
                    .map((tier) => {
                      const c = counts[tier.key] ?? 0
                      const fare = fareForTier(tier, tripType, direction)
                      return (
                        <p key={tier.key} className={styles.ticketInfoLine}>
                          {tier.label} × {c} ({formatMoney(fare, currency, numberLocale)}/{ui.perPerson})
                        </p>
                      )
                    })}
                  {selectedVehicles.map(({ key, count, fare }) => (
                    <p key={key} className={styles.ticketInfoLine}>
                      {FERRY_VEHICLE_LABELS[locale][key]} × {count} ({formatMoney(fare, currency, numberLocale)})
                    </p>
                  ))}
                </div>
              </div>

              <div className={styles.ticketDividerLine} aria-hidden>
                <span className={styles.ticketTearLabel}>{ui.tearHere}</span>
              </div>

              <div className={styles.ticketStubRight}>
                {(cashNoteText || extraFeeRows.length > 0) && (
                  <div className={styles.ticketCashBlock}>
                    {cashNoteText && (
                      <span className={styles.ticketCashNoteLabel}>
                        {cashNoteText.toLocaleUpperCase(DATE_LOCALE_MAP[locale] ?? DATE_LOCALE_MAP.tr)}:
                      </span>
                    )}
                    {extraFeeRows.map((fee, i) => (
                      <p key={i} className={styles.ticketFeeRow}>
                        {fee.label} <span className={styles.ticketFeeAmount}>{fee.amount}</span>
                      </p>
                    ))}
                  </div>
                )}
                <span className={styles.ticketTotalLabel}>{ui.totalToday}</span>
                <span className={styles.ticketTotalValue}>{formatMoney(totalPrice, currency, numberLocale)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className={styles.overlay} role="presentation">
      <button type="button" aria-label={ui.close} className={styles.backdrop} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {ferryTitle}
          </h2>
          <button type="button" onClick={onClose} aria-label={ui.close} className={styles.closeBtn}>
            <X size={20} strokeWidth={2} aria-hidden />
          </button>
        </div>

        <div className={styles.stepper}>
          {stepLabels.map((label, i) => {
            const n = (i + 1) as 1 | 2 | 3
            const done = step > n
            const active = step === n
            return (
              <div key={label} className={styles.stepGroup}>
                <div className={styles.stepItem}>
                  <span
                    className={`${styles.stepDot} ${done ? styles.stepDone : ''} ${active ? styles.stepActive : ''}`}
                  >
                    {done ? <Check size={14} strokeWidth={3} aria-hidden /> : n}
                  </span>
                  <span className={`${styles.stepLabel} ${active ? styles.stepLabelActive : ''}`}>{label}</span>
                </div>
                {i < stepLabels.length - 1 && (
                  <span className={`${styles.stepLine} ${step > n ? styles.stepLineDone : ''}`} />
                )}
              </div>
            )
          })}
        </div>

        <div className={styles.body}>
          {step === 1 && (
            <>
              {vessels && vessels.length > 0 && (
                <>
                  <div className={styles.sectionHeaderPlain}>
                    <h3 className={styles.sectionTitlePlain}>{VESSEL_TITLE[locale]}</h3>
                  </div>
                  <div className={styles.directionRow}>
                    {vessels.map((v) => {
                      const active = selectedVessel?.id === v.id
                      return (
                        <button
                          key={v.id}
                          type="button"
                          aria-pressed={active}
                          className={`${styles.directionBtn} ${styles.vesselBtn} ${active ? styles.directionActive : ''}`}
                          onClick={() => selectVessel(v)}
                        >
                          <span>
                            {v.name}
                            {v.kind && <span className={styles.vesselKind}>{FERRY_VESSEL_KIND_LABELS[locale][v.kind]}</span>}
                          </span>
                          <span className={styles.vesselPrice}>
                            {ADULT_FROM[locale]} {formatMoney(adultFareFor(v, tripType), currency, numberLocale)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.ticketType}</h3></div>
              <div className={styles.tabs}>
                {(['oneway', 'sameday', 'diffday'] as FerryTripType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`${styles.tab} ${tripType === t ? styles.tabActive : ''}`}
                    onClick={() => setTripType(t)}
                  >
                    {tripTypeLabels[t]}
                  </button>
                ))}
              </div>

              {tripType === 'oneway' && (
                <div className={styles.directionRow}>
                  <button
                    type="button"
                    className={`${styles.directionBtn} ${direction === 'departure' ? styles.directionActive : ''}`}
                    onClick={() => setDirection('departure')}
                  >
                    {departurePort} → {arrivalPort}
                  </button>
                  <button
                    type="button"
                    className={`${styles.directionBtn} ${direction === 'return' ? styles.directionActive : ''}`}
                    onClick={() => setDirection('return')}
                  >
                    {arrivalPort} → {departurePort}
                  </button>
                </div>
              )}

              <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.date}</h3></div>
              <MiniCalendar
                label={DEPARTURE_LABEL[locale] ?? DEPARTURE_LABEL.tr}
                value={departureDate}
                onChange={(iso) => {
                  setDepartureDate(iso)
                  if (tripType === 'diffday' && returnDate && returnDate < iso) setReturnDate('')
                }}
                minIso={todayIso()}
                locale={locale}
              />
              {tripType === 'diffday' && (
                <div className={styles.calendarSecond}>
                  <MiniCalendar
                    label={RETURN_LABEL[locale] ?? RETURN_LABEL.tr}
                    value={returnDate}
                    onChange={setReturnDate}
                    minIso={departureDate || todayIso()}
                    locale={locale}
                  />
                </div>
              )}
              {tripType === 'sameday' && (
                <div className={styles.calendarSecond}>
                  <div className={styles.calendarSection}>
                    <div className={`${styles.dateTrigger} ${styles.dateTriggerDisabled}`}>
                      <span className={styles.dateTriggerIcon}>
                        <CalendarIcon size={18} strokeWidth={2} aria-hidden />
                      </span>
                      <span className={styles.dateTriggerText}>
                        <span className={styles.dateTriggerLabel}>{RETURN_LABEL[locale] ?? RETURN_LABEL.tr}</span>
                        <span className={`${styles.dateTriggerValue} ${styles.dateTriggerPlaceholder}`}>
                          {SAME_DAY_RETURN_HINT[locale] ?? SAME_DAY_RETURN_HINT.tr}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.passengers}</h3></div>
              <div className={styles.passengerList}>
                {activeTiers.map((tier) => {
                  const fare = fareForTier(tier, tripType, direction)
                  const ageText = tier.minAge != null ? ui.ageRange(tier.minAge, tier.maxAge ?? null) : null
                  return (
                    <div key={tier.key} className={styles.passengerRow}>
                      <div>
                        <div className={styles.passengerLabel}>{tier.label}</div>
                        <div className={styles.passengerSub}>
                          {ageText ? `${ageText} · ` : ''}
                          {formatMoney(fare, currency, numberLocale)}
                        </div>
                      </div>
                      <div className={styles.counter}>
                        <button
                          type="button"
                          onClick={() => setCount(tier.key, -1)}
                          className={styles.counterBtn}
                          aria-label={ui.decrease(tier.label)}
                          disabled={(counts[tier.key] ?? 0) <= 0}
                        >
                          <Minus size={16} strokeWidth={2.5} aria-hidden />
                        </button>
                        <span className={styles.counterValue}>{counts[tier.key] ?? 0}</span>
                        <button
                          type="button"
                          onClick={() => setCount(tier.key, 1)}
                          className={styles.counterBtn}
                          aria-label={ui.increase(tier.label)}
                        >
                          <Plus size={16} strokeWidth={2.5} aria-hidden />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {selectedVessel?.vehicleFares && (
                <>
                  <div className={styles.sectionHeaderPlain}>
                    <h3 className={styles.sectionTitlePlain}>{VEHICLE_TITLE[locale]}</h3>
                  </div>
                  <div className={styles.passengerList}>
                    {VEHICLE_KEYS.map((key) => {
                      const label = FERRY_VEHICLE_LABELS[locale][key]
                      const count = vehicleCounts[key] ?? 0
                      return (
                        <div key={key} className={styles.passengerRow}>
                          <div>
                            <div className={styles.passengerLabel}>{label}</div>
                            <div className={styles.passengerSub}>
                              {formatMoney(vehicleFare(selectedVessel, tripType, key) ?? 0, currency, numberLocale)} ·{' '}
                              {PER_VEHICLE[locale]}
                            </div>
                          </div>
                          <div className={styles.counter}>
                            <button
                              type="button"
                              onClick={() => setVehicleCount(key, -1)}
                              className={styles.counterBtn}
                              aria-label={ui.decrease(label)}
                              disabled={count <= 0}
                            >
                              <Minus size={16} strokeWidth={2.5} aria-hidden />
                            </button>
                            <span className={styles.counterValue}>{count}</span>
                            <button
                              type="button"
                              onClick={() => setVehicleCount(key, 1)}
                              className={styles.counterBtn}
                              aria-label={ui.increase(label)}
                            >
                              <Plus size={16} strokeWidth={2.5} aria-hidden />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}

              {importantNotes.length > 0 && (
                <>
                  <div className={styles.sectionHeaderPlain}>
                    <h3 className={styles.sectionTitlePlain}>{resolvedNotesTitle}</h3>
                  </div>
                  <ul className={styles.notesListPlain}>
                    {importantNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </>
              )}

              {totalPassengers > 0 && (
                <>
                  <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.ticketSummary}</h3></div>
                  {ticketSummary}
                </>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.contactTitle}</h3></div>
              <div className={styles.formGrid}>
                <input
                  type="text"
                  placeholder={ui.firstName}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={styles.textInput}
                />
                <input
                  type="text"
                  placeholder={ui.lastName}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={styles.textInput}
                />
                <input
                  type="email"
                  placeholder={ui.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${styles.textInput} ${styles.fullWidth}`}
                />
                <div className={styles.fullWidth}>
                  <PhoneField label={ui.phone} value={phone} onChange={setPhone} compact />
                </div>
              </div>

              <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.passengerInfo}</h3></div>
              <div className={styles.travelerStack}>
                {passengerSlots.map((slot, i) => {
                  const p = passengers[i] ?? emptyPassenger()
                  const isPrimary = i === 0
                  const showNameFields = !isPrimary || primaryIsDifferentPerson
                  return (
                    <div key={i} className={styles.travelerCard}>
                      <h4 className={styles.travelerCardTitle}>
                        {ui.passengerN(i + 1)} · {slot.tierLabel}
                      </h4>

                      {isPrimary && (
                        <>
                          {!primaryIsDifferentPerson && (
                            <p className={styles.travelerSummaryLine}>
                              {firstName} {lastName}{' '}
                              <span className={styles.travelerSummaryMuted}>
                                · {ui.primarySameAsContact}
                              </span>
                            </p>
                          )}
                          <label className={styles.travelerCheckboxRow}>
                            <input
                              type="checkbox"
                              className={styles.travelerCheckbox}
                              checked={primaryIsDifferentPerson}
                              onChange={(e) => setPrimaryIsDifferentPerson(e.target.checked)}
                            />
                            <span className={styles.travelerCheckboxLabel}>{ui.notMe}</span>
                          </label>
                        </>
                      )}

                      {showNameFields && (
                        <div className={styles.travelerFormGrid}>
                          <input
                            type="text"
                            placeholder={ui.firstName}
                            value={p.firstName}
                            onChange={(e) => updatePassenger(i, { firstName: e.target.value })}
                            className={styles.textInput}
                          />
                          <input
                            type="text"
                            placeholder={ui.lastName}
                            value={p.lastName}
                            onChange={(e) => updatePassenger(i, { lastName: e.target.value })}
                            className={styles.textInput}
                          />
                        </div>
                      )}

                      <span className={styles.travelerFieldLabel}>{ui.birthDate}</span>
                      <div className={styles.travelerFormGrid}>
                        <select
                          value={p.birthDay}
                          onChange={(e) => updatePassenger(i, { birthDay: e.target.value })}
                          className={styles.select}
                        >
                          <option value="">{ui.day}</option>
                          {DAYS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <select
                          value={p.birthMonth}
                          onChange={(e) => updatePassenger(i, { birthMonth: e.target.value })}
                          className={styles.select}
                        >
                          <option value="">{ui.month}</option>
                          {(MONTH_NAMES_MAP[locale] ?? MONTHS_TR).map((m, mi) => (
                            <option key={m} value={mi + 1}>
                              {m}
                            </option>
                          ))}
                        </select>
                        <select
                          value={p.birthYear}
                          onChange={(e) => updatePassenger(i, { birthYear: e.target.value })}
                          className={`${styles.select} ${styles.fullWidth}`}
                        >
                          <option value="">{ui.year}</option>
                          {YEARS.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>

                      <NationalitySelect
                        value={p.nationality}
                        onChange={(code) => updatePassenger(i, { nationality: code })}
                        locale={locale}
                      />
                    </div>
                  )
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              {importantNotes.length > 0 && (
                <>
                  <div className={styles.sectionHeaderPlain}>
                    <h3 className={styles.sectionTitlePlain}>{resolvedNotesTitle}</h3>
                  </div>
                  <ul className={styles.notesListPlain}>
                    {importantNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </>
              )}

              <div className={styles.sectionHeaderPlain}><h3 className={styles.sectionTitlePlain}>{ui.payment}</h3></div>
              {ticketSummary}
              <p className={styles.finalNote}>{ui.finalNote(ui.sendWhatsapp)}</p>
            </>
          )}
        </div>

        <div className={styles.footer}>
          <div className={styles.footerTotal}>
            <span className={styles.footerTotalLabel}>{ui.total}</span>
            <span className={styles.footerTotalValue}>
              {totalPassengers > 0
                ? formatMoney(totalPrice, currency, numberLocale)
                : fromPrice != null
                  ? formatMoney(fromPrice, currency, numberLocale)
                  : '—'}
            </span>
          </div>
          <div className={styles.footerActions}>
            {step > 1 && (
              <button type="button" className={styles.backBtn} onClick={() => setStep((s) => (s - 1) as 1 | 2)}>
                <ChevronLeft size={18} strokeWidth={2} aria-hidden /> {ui.back}
              </button>
            )}
            {step === 1 && (
              <button type="button" className={styles.nextBtn} disabled={!step1Valid} onClick={() => setStep(2)}>
                {step1ButtonLabel}
              </button>
            )}
            {step === 2 && (
              <button type="button" className={styles.nextBtn} disabled={!step2Valid} onClick={() => setStep(3)}>
                {ui.toPayment}
              </button>
            )}
            {step === 3 && (
              <button type="button" className={styles.nextBtn} disabled={!waBaseHref} onClick={handleSend}>
                {ui.sendWhatsapp}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
