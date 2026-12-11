import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Star } from 'lucide-react'
import JsonLd from '@/components/seo/JsonLd'
import { buildItemListSchema } from '@/lib/seo'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'
import type { TourListItem } from '@/components/tours/TourCard'
import { tourCardDisplayPrice } from '@/lib/tourCardPrice'

const NUMBER_LOCALE: Record<SiteLocale, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

/** Gizlilik Politikası'ndaki ticari marka adı (veri sorumlusu bölümü). */
const BRAND = 'Poseidon Tekne Turu'

/** Özet cümlesindeki iç bağlantılar (anahtar kelimeli bağlantı metni). */
type SummaryLinks = {
  tours: (text: string) => ReactNode
  /** Yat bölümü kapalıysa null: cümleden yat kısmı tamamen çıkar. */
  yachts: ((text: string) => ReactNode) | null
}

type Copy = {
  heading: string
  /** Tanım cümlesi ("X, … olan bir …dır") + kısa cevap. */
  summary: (l: SummaryLinks) => ReactNode
  /** Anasayfadaki yorumlar bölümüyle aynı puan/sayı biçimi. */
  rating: (rating: string, count: string) => string
  reviewsLink: string
  caption: string
  cols: { tour: string; duration: string; departure: string; price: string }
  perPerson: string
  perGroup: string
  viewAll: string
  updated: string
}

const COPY: Record<SiteLocale, Copy> = {
  tr: {
    heading: 'Çeşme tekne turları bir bakışta',
    summary: ({ tours, yachts }) => (
      <>
        {BRAND}, Çeşme&apos;de {tours('günlük tekne turları')}
        {yachts && <> ve {yachts('özel yat kiralama')}</>} hizmeti sunan, TÜRSAB üyesi bir aile işletmesidir. Kaliteli
        zaman anlayışıyla, müşteri konforu için teknelerine kapasitesinin yalnızca %60&apos;ı kadar yolcu alır; teknelerde
        VIP şezlonglar, cabanalar ve premium hizmet sunar. Biletler online alınır, rezervasyon onayı e-postayla
        gönderilir.
      </>
    ),
    rating: (rating, count) => `${rating} / 5.0 puan · ${count}+ doğrulanmış misafir yorumu`,
    reviewsLink: 'Google yorumları',
    caption: 'Popüler turların süre, kalkış noktası ve fiyat karşılaştırması',
    cols: { tour: 'Tur', duration: 'Süre', departure: 'Kalkış', price: 'Başlangıç fiyatı' },
    perPerson: 'kişi başı',
    perGroup: 'grup fiyatı',
    viewAll: 'Tüm Turları Görüntüle',
    updated: 'Son güncelleme',
  },
  en: {
    heading: 'Çeşme boat tours at a glance',
    summary: ({ tours, yachts }) => (
      <>
        {BRAND} is a family-run, TÜRSAB-member tour operator in Çeşme offering {tours('daily boat tours')}
        {yachts && <> and {yachts('private yacht charters')}</>}. Built around quality time, it fills its boats to only
        60% of capacity for guests&apos; comfort and offers VIP sun loungers, cabanas and premium service on board.
        Tickets are booked online and confirmed by email.
      </>
    ),
    rating: (rating, count) => `Rated ${rating} / 5.0 by ${count}+ verified guests`,
    reviewsLink: 'Google reviews',
    caption: 'Duration, departure point and price of our most popular tours',
    cols: { tour: 'Tour', duration: 'Duration', departure: 'Departure', price: 'From' },
    perPerson: 'per person',
    perGroup: 'per group',
    viewAll: 'View All Tours',
    updated: 'Last updated',
  },
  de: {
    heading: 'Bootstouren in Çeşme auf einen Blick',
    summary: ({ tours, yachts }) => (
      <>
        {BRAND} ist ein familiengeführter Tourveranstalter und TÜRSAB-Mitglied in Çeşme mit{' '}
        {tours('täglichen Bootstouren')}
        {yachts && <> und {yachts('privaten Yachtcharters')}</>}. Für hochwertige, entspannte Zeit an Bord und den Komfort
        der Gäste werden die Boote nur zu 60 % ihrer Kapazität belegt; an Bord gibt es VIP-Sonnenliegen, Cabanas und
        Premium-Service. Tickets werden online gebucht und per E-Mail bestätigt.
      </>
    ),
    rating: (rating, count) => `Bewertet mit ${rating} / 5.0 von über ${count} verifizierten Gästen`,
    reviewsLink: 'Google-Bewertungen',
    caption: 'Dauer, Abfahrtsort und Preis unserer beliebtesten Touren',
    cols: { tour: 'Tour', duration: 'Dauer', departure: 'Abfahrt', price: 'Ab' },
    perPerson: 'pro Person',
    perGroup: 'pro Gruppe',
    viewAll: 'Alle Touren anzeigen',
    updated: 'Zuletzt aktualisiert',
  },
  ru: {
    heading: 'Морские прогулки в Чешме: коротко',
    summary: ({ tours, yachts }) => (
      <>
        {BRAND} — семейный туроператор в Чешме, член TÜRSAB, который проводит{' '}
        {tours('ежедневные морские прогулки')}
        {yachts && <> и сдаёт {yachts('яхты в частную аренду')}</>}. Ради качественного отдыха и комфорта гостей лодки
        заполняются лишь на 60% вместимости; на борту — VIP-шезлонги, беседки-кабаны и премиальный сервис. Билеты
        бронируются онлайн, подтверждение приходит по электронной почте.
      </>
    ),
    rating: (rating, count) => `Оценка ${rating} / 5.0 от более чем ${count} проверенных гостей`,
    reviewsLink: 'Отзывы Google',
    caption: 'Продолжительность, место отправления и цена популярных туров',
    cols: { tour: 'Тур', duration: 'Длительность', departure: 'Отправление', price: 'Цена от' },
    perPerson: 'с человека',
    perGroup: 'за группу',
    viewAll: 'Посмотреть все туры',
    updated: 'Обновлено',
  },
}

/**
 * Ana sayfa "bir bakışta" bölümü: yapay zekâ özetlerinin ve aramadaki kısa
 * cevapların doğrudan alıntılayabileceği bir tanım cümlesi + popüler turların
 * karşılaştırma tablosu. Tüm değerler turların kendi verisinden gelir
 * (süre/kalkış: tur "hızlı bilgiler", fiyat: kartlardaki fiyat).
 *
 * HTML'de gerçek bir <table> (başlıklar ekran okuyucu/tarayıcı botları için
 * sr-only) ama görünümde küçük fotoğraflı sade bir liste: her satır blok/flex,
 * küçük görsel satıra göre mutlak konumlu, tur linki tüm satırı kaplar.
 *
 * Arama için ek olarak: özet cümlesinde tur/yat sayfalarına anahtar kelimeli iç
 * bağlantılar, yorumlar bölümüyle aynı (TravelAgency şemasındaki) puan satırı ve
 * tablodaki turların ItemList şeması.
 */
export default function HomeAtAGlance({
  tours,
  hasYachts,
  updatedAt,
  rating,
  locale,
}: {
  tours: TourListItem[]
  hasYachts: boolean
  /** Tablodaki turların en yeni güncellenme zamanı (Sanity _updatedAt). */
  updatedAt: string | null
  /** Anasayfa yorumlar bölümünün canlı toplamı; şemadaki aggregateRating ile aynı. */
  rating?: { value: number; count: number; url: string | null } | null
  locale: SiteLocale
}) {
  const rows = tours.filter((t) => t.title && t.slug)
  if (rows.length === 0) return null

  const copy = COPY[locale]
  const numLoc = NUMBER_LOCALE[locale]
  const price = (n: number) => `${n.toLocaleString(numLoc)} ₺`
  // Kartlarla aynı fiyat (Sanity'de kart indirimi açıksa indirimli).
  const shownPrice = (t: TourListItem) => tourCardDisplayPrice(t)
  const updated = updatedAt ? new Date(updatedAt) : null
  const updatedValid = updated && !Number.isNaN(updated.getTime()) ? updated : null
  const showRating = rating != null && rating.count > 0 && Number.isFinite(rating.value)

  const inlineLink = (href: string) => (text: string) => (
    <Link
      href={withLocalePath(locale, href)}
      className="font-semibold text-[var(--secondary,#131719)] underline decoration-primary/40 decoration-2 underline-offset-[3px] transition-colors hover:text-[var(--primary,#2168b8)] hover:decoration-primary"
    >
      {text}
    </Link>
  )

  const itemListSchema = {
    ...buildItemListSchema(
      rows.map((t) => ({
        name: t.title!.replace(/\s+/g, ' ').trim(),
        url: withLocalePath(locale, `/tur/${t.slug}`),
        ...(t.coverImageUrl ? { image: t.coverImageUrl } : {}),
      })),
    ),
    name: copy.heading,
  }

  return (
    <section className="w-full bg-white py-14 md:py-20" aria-labelledby="home-glance-heading">
      <JsonLd data={itemListSchema} />
      {/* Mobil sıra: giriş → liste → buton/tarih. lg'de giriş + buton solda, liste sağda. */}
      <div className="mx-auto max-w-[1200px] px-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16">
        {/* Başlık/metin stili ana sayfanın diğer bölümleriyle aynı (Hakkımızda, SSS, Popüler Turlar). */}
        <div className="text-center lg:col-start-1 lg:row-start-1 lg:text-left">
          <h2
            id="home-glance-heading"
            className="m-0 text-[28px] font-black uppercase leading-[1.15] text-[var(--secondary,#131719)] [text-wrap:balance] sm:text-[32px] md:text-[36px] lg:text-[40px]"
            style={{ fontFamily: 'var(--font-family-title, var(--font-family))', fontWeight: 900, WebkitTextStroke: '0.6px currentColor' }}
          >
            {copy.heading}
          </h2>
          <p className="mx-auto mt-4 max-w-[560px] text-[15px] leading-relaxed text-[var(--text-color,#58595b)] md:mt-5 md:text-base lg:mx-0">
            {copy.summary({ tours: inlineLink('/turlar'), yachts: hasYachts ? inlineLink('/yat-kiralama') : null })}
          </p>
          {showRating && (
            <p className="mx-auto mt-4 flex max-w-[560px] flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[14px] text-[var(--secondary,#131719)] lg:mx-0 lg:justify-start">
              <span className="inline-flex items-center gap-0.5" aria-hidden>
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${i < Math.round(rating!.value) ? 'fill-[#f5b301] text-[#f5b301]' : 'fill-[#e5e5e5] text-[#e5e5e5]'}`}
                  />
                ))}
              </span>
              <span className="font-semibold">
                {copy.rating(rating!.value.toFixed(1), rating!.count.toLocaleString(numLoc))}
              </span>
              {rating!.url && (
                <a
                  href={rating!.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--primary,#2168b8)] underline decoration-primary/40 underline-offset-[3px] hover:decoration-primary"
                >
                  {copy.reviewsLink}
                </a>
              )}
            </p>
          )}
        </div>

        <table className="mt-8 w-full border-collapse text-left lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:-mt-4">
          <caption className="sr-only">{copy.caption}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">{copy.cols.tour}</th>
              <th scope="col">{copy.cols.duration}</th>
              <th scope="col">{copy.cols.departure}</th>
              <th scope="col">{copy.cols.price}</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-[#ebebeb]">
            {rows.map((t) => {
              const p = shownPrice(t)
              const per = t.privateTour ? copy.perGroup : copy.perPerson
              return (
                <tr
                  key={t._id}
                  className="group relative flex min-h-[104px] flex-wrap content-center items-baseline py-4 pl-[88px] sm:min-h-[120px] sm:pl-[108px] sm:pr-[132px]"
                >
                  <th scope="row" className="block w-full p-0 text-left font-normal">
                    {t.coverImageUrl ? (
                      <Image
                        src={t.coverImageUrl}
                        alt=""
                        width={176}
                        height={176}
                        sizes="(min-width: 640px) 88px, 72px"
                        className="absolute left-0 top-1/2 h-[72px] w-[72px] -translate-y-1/2 rounded-xl object-cover transition-opacity duration-200 group-hover:opacity-90 sm:h-[88px] sm:w-[88px]"
                      />
                    ) : (
                      <span
                        className="absolute left-0 top-1/2 h-[72px] w-[72px] -translate-y-1/2 rounded-xl bg-[#f2f2f2] sm:h-[88px] sm:w-[88px]"
                        aria-hidden
                      />
                    )}
                    {/* Link tüm satırı kaplar (after:inset-0); metin yine tur adı. */}
                    <Link
                      href={withLocalePath(locale, `/tur/${t.slug}`)}
                      className="text-[15px] font-bold leading-snug text-[var(--secondary,#131719)] no-underline transition-colors duration-200 after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:text-[var(--primary,#2168b8)] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[var(--primary,#2168b8)] sm:text-[16px]"
                    >
                      {t.title?.trim()}
                    </Link>
                  </th>
                  <td className="mt-1 p-0 text-[14px] text-[var(--text-color,#58595b)]">{t.durationLabel?.trim() || '—'}</td>
                  <td className="mt-1 p-0 text-[14px] text-[var(--text-color,#58595b)] before:mx-1.5 before:content-['·']">
                    {t.departureLabel?.trim() || '—'}
                  </td>
                  {/* Fiyat dili tur kartlarıyla aynı: kalın rakam + küçük büyük harfli birim. */}
                  <td className="mt-1.5 w-full p-0 sm:absolute sm:right-0 sm:top-1/2 sm:mt-0 sm:w-auto sm:-translate-y-1/2 sm:text-right">
                    {p != null ? (
                      <>
                        <span className="whitespace-nowrap text-[16px] font-extrabold tabular-nums tracking-tight text-[var(--secondary,#131719)] sm:block sm:text-[18px]">
                          {price(p)}
                        </span>{' '}
                        <span className="ml-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted,#81848b)] sm:ml-0 sm:mt-0.5 sm:block">
                          {per}
                        </span>
                      </>
                    ) : (
                      <span className="text-[var(--text-color,#58595b)]">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <div className="mt-8 text-center lg:col-start-1 lg:row-start-2 lg:mt-8 lg:self-start lg:text-left">
          {/* Popüler Turlar bölümündeki "Tüm turları görüntüle" ile aynı buton. */}
          <Link
            href={withLocalePath(locale, '/turlar')}
            className="inline-flex h-11 min-w-[180px] items-center justify-center rounded-lg border-2 bg-transparent px-6 text-[14px] font-extrabold uppercase tracking-wide no-underline transition duration-200 hover:scale-105 hover:bg-[var(--primary)]/[0.06] sm:h-12 sm:px-8 sm:text-[15px]"
            style={{ borderColor: 'var(--primary, #2168b8)', color: 'var(--primary, #2168b8)' }}
          >
            {copy.viewAll}
          </Link>
          {updatedValid && (
            <p className="mt-4 text-[12px] text-[var(--muted,#81848b)]">
              {copy.updated}:{' '}
              <time dateTime={updatedValid.toISOString()}>
                {updatedValid.toLocaleDateString(numLoc, { day: 'numeric', month: 'long', year: 'numeric' })}
              </time>
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
