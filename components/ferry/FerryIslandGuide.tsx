import Image from 'next/image'
import type { SiteLocale } from '@/lib/i18n/config'
import { getFerryPageUiStrings } from '@/lib/i18n/strings/ferryPage'
import { ISLAND_PHOTOS, type IslandGuideText, type IslandPhotoKey } from '@/lib/ferry/islandGuides'
import styles from './FerryContent.module.css'

type FerryIslandGuideProps = {
  guide: IslandGuideText
  /** Sayfada kullanılan tüm ada fotoğrafları (galeri dahil) — lisans gereği kaynak satırında listelenir. */
  creditPhotos: IslandPhotoKey[]
  locale: SiteLocale
}

/** Tur sayfasındaki "Öne çıkanlar" ile aynı mavi noktalı liste. */
function BulletList({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className={styles.bullets}>
      {items.map((item) => (
        <li key={item.title}>
          <strong>{item.title.replace(/[:?]$/, (m) => (m === '?' ? '?' : ''))}</strong>
          {item.title.endsWith('?') ? ' ' : ': '}
          {item.text}
        </li>
      ))}
    </ul>
  )
}

/** Feribot hattı sayfası: varış adası hakkında kısa rehber (gezilecek yerler, plajlar, pratik bilgiler). */
export default function FerryIslandGuide({ guide, creditPhotos, locale }: FerryIslandGuideProps) {
  const ui = getFerryPageUiStrings(locale)
  const photoCards = guide.mustSee.filter((item) => item.photo)
  const otherPlaces = guide.mustSee.filter((item) => !item.photo)
  const credits = Array.from(new Set(creditPhotos)).map((key) => ({ key, photo: ISLAND_PHOTOS[key] }))

  return (
    <section aria-labelledby="ferry-island-heading">
      <h2 id="ferry-island-heading" className="tourSectionHeading">
        {guide.heading}
      </h2>
      {guide.intro.map((paragraph, i) => (
        <p key={i} className={styles.text}>
          {paragraph}
        </p>
      ))}

      <h3 className={styles.subheading}>{ui.islandMustSee}</h3>
      {photoCards.length > 0 && (
        <ul className={styles.places}>
          {photoCards.map((item) => {
            const photo = ISLAND_PHOTOS[item.photo!]
            return (
              <li key={item.name}>
                <div className={styles.placePhoto}>
                  <Image
                    src={photo.src}
                    alt={photo.caption[locale]}
                    fill
                    quality={85}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 300px"
                    className="object-cover"
                  />
                </div>
                <p className={styles.placeName}>{item.name}</p>
                <p className={styles.text}>{item.text}</p>
              </li>
            )
          })}
        </ul>
      )}
      {otherPlaces.length > 0 && <BulletList items={otherPlaces.map((p) => ({ title: p.name, text: p.text }))} />}

      <h3 className={styles.subheading}>{ui.islandBeaches}</h3>
      <BulletList items={guide.beaches.map((b) => ({ title: b.name, text: b.text }))} />

      <h3 className={styles.subheading}>{ui.islandPractical}</h3>
      <BulletList items={guide.practical} />

      {credits.length > 0 && (
        <p className={styles.credits}>
          {ui.photoCredits}:{' '}
          {credits.map(({ key, photo }, i) => (
            <span key={key}>
              {photo.caption[locale]} —{' '}
              <a href={photo.credit.sourceUrl} target="_blank" rel="noopener noreferrer">
                {photo.credit.author}
              </a>{' '}
              (
              <a href={photo.credit.licenseUrl} target="_blank" rel="noopener noreferrer license">
                {photo.credit.license}
              </a>
              ){i < credits.length - 1 ? ' · ' : ', Wikimedia Commons'}
            </span>
          ))}
        </p>
      )}
    </section>
  )
}
