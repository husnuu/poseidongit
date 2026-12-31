import Link from 'next/link'
import HomeCardStrip from '@/components/home/HomeCardStrip'
import FerryRouteCard, { type FerryRouteListItem } from '@/components/ferry/FerryRouteCard'
import type { SiteLocale } from '@/lib/i18n/config'
import { withLocalePath } from '@/lib/i18n/paths'

const TEXTS: Record<
  SiteLocale,
  { title: string; cta: string; listAria: string; prev: string; next: string }
> = {
  tr: {
    title: 'Yunan Adaları Feribot',
    cta: 'Tüm feribot hatları',
    listAria: 'Feribot hatları listesi',
    prev: 'Önceki hatlar',
    next: 'Sonraki hatlar',
  },
  en: {
    title: 'Greek Islands Ferries',
    cta: 'All ferry routes',
    listAria: 'Ferry routes',
    prev: 'Previous routes',
    next: 'Next routes',
  },
  de: {
    title: 'Fähren zu den griechischen Inseln',
    cta: 'Alle Fährverbindungen',
    listAria: 'Fährverbindungen',
    prev: 'Vorherige Verbindungen',
    next: 'Nächste Verbindungen',
  },
  ru: {
    title: 'Паромы на греческие острова',
    cta: 'Все паромные маршруты',
    listAria: 'Паромные маршруты',
    prev: 'Предыдущие маршруты',
    next: 'Следующие маршруты',
  },
}

/** Anasayfa: "Özel tekne kiralama" bölümünün altında feribot hattı kartları (PopularYachtsSection ile aynı kaydırmalı düzen). */
export default function HomeFerrySection({ routes, locale = 'tr' }: { routes: FerryRouteListItem[]; locale?: SiteLocale }) {
  const t = TEXTS[locale] ?? TEXTS.tr

  if (routes.length === 0) return null

  return (
    <section className="w-full bg-white py-14 md:py-20" aria-labelledby="home-ferry-heading">
      <div className="mx-auto max-w-[1200px] px-4">
        <header className="mb-10 text-center md:mb-12">
          <h2
            id="home-ferry-heading"
            className="mb-3 text-[length:var(--fs-section-title)] font-black uppercase leading-[1.2]"
            style={{
              fontFamily: 'var(--font-family-title, var(--font-family))',
              fontWeight: 900,
              WebkitTextStroke: '0.4px currentColor',
              color: 'var(--primary, #2168b8)',
            }}
          >
            {t.title}
          </h2>
        </header>

        <HomeCardStrip label={t.listAria} prevLabel={t.prev} nextLabel={t.next}>
          {routes.map((route) => (
            <FerryRouteCard key={route._id} route={route} locale={locale} />
          ))}
        </HomeCardStrip>

        <p className="mt-8 text-center md:mt-10">
          <Link
            href={withLocalePath(locale, '/feribot')}
            className="inline-flex min-h-[48px] items-center justify-center rounded-lg border-2 bg-white px-8 py-3 text-[14px] font-extrabold uppercase tracking-wide shadow-sm transition duration-200 hover:scale-105 hover:bg-[var(--primary)]/[0.06] sm:text-[15px]"
            style={{ borderColor: 'var(--primary, #2168b8)', color: 'var(--primary, #2168b8)' }}
          >
            {t.cta}
          </Link>
        </p>
      </div>
    </section>
  )
}
