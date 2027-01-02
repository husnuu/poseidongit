import type { SiteLocale } from '@/lib/i18n/config'

const PHOTO_LABEL: Record<SiteLocale, string> = { tr: 'Fotoğraf', en: 'Photo', de: 'Foto', ru: 'Фото' }

/** Lisans adı depoda Türkçe yazılı: CC adları her dilde aynı, "Kamu malı" çevrilir. */
const PUBLIC_DOMAIN: Record<SiteLocale, string> = { tr: 'Kamu malı', en: 'Public domain', de: 'Gemeinfrei', ru: 'Общественное достояние' }

export type PhotoCreditData = {
  credit?: string | null
  creditUrl?: string | null
  license?: string | null
  licenseUrl?: string | null
}

/** "Fotoğraf: Ad, CC BY 4.0" — serbest lisanslı görsellerin zorunlu kaynak satırı. */
export default function PhotoCredit({ photo, locale }: { photo: PhotoCreditData; locale: SiteLocale }) {
  if (!photo.credit) return null
  const license = photo.license === PUBLIC_DOMAIN.tr ? PUBLIC_DOMAIN[locale] : photo.license
  return (
    <>
      {PHOTO_LABEL[locale]}:{' '}
      {photo.creditUrl ? (
        <a href={photo.creditUrl} target="_blank" rel="noopener noreferrer">
          {photo.credit}
        </a>
      ) : (
        photo.credit
      )}
      {license && ', '}
      {license &&
        (photo.licenseUrl ? (
          <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license">
            {license}
          </a>
        ) : (
          license
        ))}
    </>
  )
}
