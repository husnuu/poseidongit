'use client'

import type { BookingWizardUi } from '@/lib/i18n/bookingWizardUi'
import { ExternalLink } from 'lucide-react'
import styles from './ReservationTicket.module.css'

type L = Record<string, string>

const TOTAL_PRICE_LABEL: L = { tr: 'Toplam Ücret:', en: 'Total price:', de: 'Gesamtpreis:', ru: 'Итого:' }
const MEETING_POINT_LABEL: L = { tr: 'Hareket noktası', en: 'Departure point', de: 'Abfahrtsort', ru: 'Место отправления' }
const BOAT_LABEL: L = { tr: 'Tekneniz', en: 'Your boat', de: 'Ihr Boot', ru: 'Ваш корабль' }
const CLASS_LABEL: L = { tr: 'Sınıf', en: 'Class', de: 'Klasse', ru: 'Класс' }
const LOCA_LABEL: L = { tr: 'Loca', en: 'Booth', de: 'Loge', ru: 'Ложа' }
const GUEST_LABEL: L = { tr: 'Misafir:', en: 'Guests:', de: 'Gäste:', ru: 'Гости:' }
const DATE_LABEL: L = { tr: 'Tarih', en: 'Date', de: 'Datum', ru: 'Дата' }
const TIME_LABEL: L = { tr: 'Kalkış saati', en: 'Departure', de: 'Abfahrt', ru: 'Отправление' }
const DATE_PENDING_LABEL: L = { tr: 'Tarih seçilmedi', en: 'No date selected', de: 'Kein Datum gewählt', ru: 'Дата не выбрана' }
const TEAR_LABEL: L = { tr: 'Buradan yırtın', en: 'Tear here', de: 'Hier abreißen', ru: 'Линия отрыва' }
const PRICE_PENDING_LABEL: L = {
  tr: 'Sınıf seçiminden sonra',
  en: 'After choosing a class',
  de: 'Nach Klassenwahl',
  ru: 'После выбора класса',
}

const CONFIRMATION_EMAIL_LABEL: L = {
  tr: 'Onay e-postası şu adrese gönderilecek:',
  en: 'A confirmation email will be sent to:',
  de: 'Eine Bestätigungs-E-Mail wird gesendet an:',
  ru: 'Подтверждение будет отправлено на:',
}

/** "YYYY-MM-DD" tarihini biletteki gibi "Pazar, 27 Eylül 2026" biçimine çevirir
    (Intl'in kendi hafta günü sırası tr-TR'de tarihin SONUNA koyduğu için elle birleştiriyoruz). */
export function formatTicketDateLabel(dateStr: string, ui: BookingWizardUi): string {
  const localeTag = ui.locale === 'tr' ? 'tr-TR' : ui.locale === 'de' ? 'de-DE' : 'en-US'
  const d = new Date(dateStr + 'T00:00:00')
  const weekday = d.toLocaleDateString(ui.numberLocale, { weekday: 'long' })
  const dayMonthYear = d.toLocaleDateString(ui.numberLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const weekdayCap = weekday.charAt(0).toLocaleUpperCase(localeTag) + weekday.slice(1)
  return `${weekdayCap}, ${dayMonthYear}`
}

/** Filodaki varsayılan tekne (site sahibi tarafından belirtildi — Sanity'de
    kaptan/host alanı kişi ismi taşıdığı için "Tekneniz" satırında bunun yerine kullanılır). */
export const DEFAULT_BOAT_NAME = 'Poseidon 2'

/** Sanity'de tekne adı girilmemiş eski turlar için önceki sabit eşleme
    (Sanity'deki "Biletteki tekne adı" doldurulunca o kullanılır). */
const BOAT_NAME_BY_TOUR_SLUG: Record<string, string> = {
  'cesme-tuplu-dalis-turu': 'Güneşim',
}

/** Biletteki "Tekne" satırı: Sanity'deki "Biletteki tekne adı" → (eski eşleme) → Poseidon 2. */
export function boatNameForTour(tour?: { slug?: string | null; ticketBoatName?: string | null } | null): string {
  const fromSanity = tour?.ticketBoatName?.trim()
  if (fromSanity) return fromSanity
  if (tour?.slug && BOAT_NAME_BY_TOUR_SLUG[tour.slug]) return BOAT_NAME_BY_TOUR_SLUG[tour.slug]
  return DEFAULT_BOAT_NAME
}

/** Biletteki "Hareket noktası" bağlantısı: Sanity'deki "Nerede" bölümünün harita linki. */
export function meetingMapHrefForTour(
  tour?: { whereSection?: { enabled?: boolean | null; locationMapLink?: string | null } | null } | null,
): string | null {
  const href = tour?.whereSection?.enabled ? tour.whereSection.locationMapLink?.trim() : null
  return href && /^https?:\/\//.test(href) ? href : null
}

export interface ReservationTicketGuestLine {
  /** Örn. "1" veya "2 Yetişkin" */
  label: string
  /** Kişi başı ücret, örn. "1.500 ₺" — sınıf seçilmeden hesaplanamıyorsa boş bırakılır. */
  unitPriceText?: string | null
}

export interface ReservationTicketRow {
  label: string
  value: string
  /** true ise kapora satırı gibi vurgulu gösterilir. */
  emphasis?: boolean
}

export interface ReservationTicketProps {
  ui: Pick<BookingWizardUi, 'locale' | 'numberLocale'>
  tourTitle: string
  /** Örn. "Tam Gün (yaklaşık 7 saat)" — sadece gerçek veri varsa gösterilir. */
  durationText?: string | null
  /** Sanity'deki gerçek kaptan/host adı — sadece tanımlıysa gösterilir (uydurma isim yok). */
  hostName?: string | null
  /** Örn. "Çeşme Sahil" — sadece gerçek veri varsa gösterilir. */
  meetingLocation?: string | null
  /** Varsa hareket noktası haritaya bağlanır. */
  meetingMapHref?: string | null
  /** Seçilen bilet sınıfının görünen adı (örn. "First Class") — seçilmediyse gösterilmez. */
  classLabel?: string | null
  /** First Class için seçilen loca numaraları (örn. ["L1", "L2"]) — sadece First Class'ta ve seçim yapıldıysa gösterilir. */
  locaIds?: string[] | null
  /** Tur alanlarına uymayan ek satırlar (feribot: tekne, yolcu, araç). */
  infoRows?: ReservationTicketRow[]
  guestLines: ReservationTicketGuestLine[]
  /** Hafta günü + uzun tarih, örn. "Pazar, 27 Eylül 2026" — tarih seçilmediyse null. */
  dateLabel?: string | null
  /** Örn. "10:50" — tur için tanımlıysa. */
  timeLabel?: string | null
  /** Büyük mavi satırın ekran okuyucu adı (varsayılan: kalkış saati). */
  timeSrLabel?: string
  /** Tarih seçilmeden sağ parçada yazı yerine gri kutular gösterilir (yat kiralama). */
  skeleton?: boolean
  /** Ücret yokken gösterilecek yazı (varsayılan: "Sınıf seçiminden sonra"). */
  pricePendingText?: string
  /** Toplam ücret (₺) — sınıf seçilmeden hesaplanamıyorsa null (yer tutucu gösterilir, uydurma değer yok). */
  totalValue?: number | null
  /** ₺ dışındaki para birimi için hazır yazı (feribot: "40 €"). */
  totalText?: string | null
  /** Ekstra / kapora / kalan tutar satırları — biletin altında listelenir (3. adımda). */
  breakdownRows?: ReservationTicketRow[]
  /** Girilmişse biletin altında "Onay e-postası şu adrese gönderilecek: …" notu gösterilir. */
  confirmationEmail?: string | null
}

/** Yırtmalı bilet görünümlü rezervasyon özeti: solda tur adı ve sefer bilgileri,
    kesik çizginin sağında saat, tarih ve toplam ücret. Henüz seçilmemiş
    alanlar uydurma değer yerine soluk bir yer tutucuyla gösterilir. */
export default function ReservationTicket({
  ui,
  tourTitle,
  durationText,
  hostName,
  meetingLocation,
  meetingMapHref,
  classLabel,
  locaIds,
  infoRows,
  guestLines,
  dateLabel,
  timeLabel,
  timeSrLabel,
  skeleton = false,
  pricePendingText,
  totalValue,
  totalText,
  breakdownRows,
  confirmationEmail,
}: ReservationTicketProps) {
  const t = (m: L) => m[ui.locale] ?? m.tr
  const locaIdsClean = (locaIds ?? []).filter((x) => x?.trim())
  const guestText = guestLines
    .map((g) => `${g.label}${g.unitPriceText ? ` × ${g.unitPriceText}` : ''}`)
    .join(', ')

  const meetingText = meetingLocation?.trim()

  return (
    <>
      <div className={styles.papers}>
        <div className={styles.ticket}>
          <div className={styles.main}>
            <p className={styles.title}>{tourTitle}</p>
            <div className={styles.info}>
              {durationText && <p className={styles.duration}>{durationText}</p>}
              {hostName && (
                <p>
                  {t(BOAT_LABEL)} <span className={styles.accent}>{hostName}</span>
                </p>
              )}
              {meetingText && (
                <p>
                  {t(MEETING_POINT_LABEL)}{' '}
                  {meetingMapHref ? (
                    <a href={meetingMapHref} target="_blank" rel="noopener noreferrer" className={styles.accent}>
                      {meetingText}
                      <ExternalLink className={styles.linkIcon} strokeWidth={2.4} aria-hidden />
                    </a>
                  ) : (
                    <span className={styles.accent}>{meetingText}</span>
                  )}
                </p>
              )}
              {classLabel && (
                <p>
                  {t(CLASS_LABEL)}{' '}
                  <span className={styles.accent}>
                    {classLabel}
                    {locaIdsClean.length > 0 && ` · ${t(LOCA_LABEL)} ${locaIdsClean.join(', ')}`}
                  </span>
                </p>
              )}
              {infoRows?.map((row) => (
                <p key={row.label}>
                  {row.label} <span className={row.emphasis ? styles.strong : styles.accent}>{row.value}</span>
                </p>
              ))}
              {guestText && (
                <p>
                  {t(GUEST_LABEL)} <span className={styles.strong}>{guestText}</span>
                </p>
              )}
            </div>
          </div>

          <div className={styles.stub}>
            <span className={styles.notchTop} aria-hidden />
            <span className={styles.notchBottom} aria-hidden />
            <span className={styles.tear} aria-hidden>
              <span>{t(TEAR_LABEL)}</span>
            </span>
            <div>
              {timeLabel && (
                <p className={styles.time}>
                  <span className="sr-only">{timeSrLabel ?? t(TIME_LABEL)}: </span>
                  {timeLabel}
                </p>
              )}
              {dateLabel ? (
                <p className={styles.date}>
                  <span className="sr-only">{t(DATE_LABEL)}: </span>
                  {dateLabel}
                </p>
              ) : skeleton ? (
                <>
                  <span className="sr-only">{t(DATE_PENDING_LABEL)}</span>
                  <span className={styles.skeleton} style={{ width: '72%', height: 24 }} aria-hidden />
                  <span className={styles.skeleton} style={{ width: '92%', height: 16 }} aria-hidden />
                </>
              ) : (
                <p className={styles.pending}>{t(DATE_PENDING_LABEL)}</p>
              )}
            </div>
            <div>
              <p className={styles.totalLabel}>{t(TOTAL_PRICE_LABEL)}</p>
              {totalText ? (
                <p className={styles.totalValue}>{totalText}</p>
              ) : totalValue != null ? (
                <p className={styles.totalValue}>{totalValue.toLocaleString(ui.numberLocale)} ₺</p>
              ) : skeleton && !dateLabel ? (
                <span className={styles.skeleton} style={{ width: '80%', height: 24 }} aria-hidden />
              ) : (
                <p className={styles.pending}>{pricePendingText ?? t(PRICE_PENDING_LABEL)}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {breakdownRows && breakdownRows.length > 0 && (
        <div className={styles.breakdown}>
          {breakdownRows.map((row, i) => (
            <div key={i} className={`${styles.breakdownRow} ${row.emphasis ? styles.breakdownRowEmphasis : ''}`}>
              <span className={styles.breakdownLabel}>{row.label}</span>
              <span className={styles.breakdownValue}>{row.value}</span>
            </div>
          ))}
        </div>
      )}
      {confirmationEmail && (
        <p className={styles.emailNote}>
          {t(CONFIRMATION_EMAIL_LABEL)} <span className={styles.emailValue}>{confirmationEmail}</span>
        </p>
      )}
    </>
  )
}
