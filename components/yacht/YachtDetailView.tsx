import dynamic from 'next/dynamic'
import JsonLd from '@/components/seo/JsonLd'
import Breadcrumb from '@/components/common/Breadcrumb'
import {
  buildBreadcrumbSchema,
  buildFAQSchema,
  buildTourSchema,
  absoluteUrl,
  portableTextToPlainText,
} from '@/lib/seo'
import { withLocalePath } from '@/lib/i18n/paths'
import { withYachtDefaults } from '@/lib/yachtDefaults'
import { buildYachtPhotoGridImages } from '@/lib/yachtImages'
import type { YachtRentalDocument } from '@/lib/yachtTypes'
import IncludedNotIncluded from '@/components/IncludedNotIncluded'
import YachtHeader from '@/components/yacht/YachtHeader'
import YachtDescription from '@/components/yacht/YachtDescription'
import YachtFeatures from '@/components/yacht/YachtFeatures'
import YachtPolicySections, { YACHT_MARINA_ANCHOR } from '@/components/yacht/YachtPolicySections'
import YachtRelatedSections from '@/components/yacht/YachtRelatedSections'
import YachtRouteSection from '@/components/yacht/YachtRouteSection'
import YachtFAQAccordion from '@/components/yacht/YachtFAQAccordion'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import { getTourPageUi } from '@/lib/i18n/tourPageUi'
import ScrollReveal from '@/components/ui/ScrollReveal'

/** Ağır client alt ağaçları ayrı chunk — ChunkLoadError / timeout riskini azaltır */
const PhotoGrid = dynamic(() => import('@/components/PhotoGrid'), {
  loading: () => (
    <div
      className="w-full min-h-[300px] bg-zinc-100 motion-safe:animate-pulse"
      aria-busy
      aria-label={getYachtUi('tr').galleryLoadingAria}
    />
  ),
})

const YachtInquiryExperience = dynamic(
  () => import('@/components/yacht/YachtInquiryExperience'),
  {
    loading: () => (
      <aside className="hidden lg:block lg:w-[360px] lg:flex-shrink-0" aria-hidden>
        <div className="sticky top-6 h-[480px] w-full rounded-xl border border-zinc-100 bg-zinc-50 motion-safe:animate-pulse" />
      </aside>
    ),
  }
)

interface YachtDetailViewProps {
  locale: SiteLocale
  yacht: YachtRentalDocument
  /** SEO ve breadcrumb için tam yol (örn. /yat-kiralama/cesme/gulet-ada) */
  path: string
  /** Footer WhatsApp numarasından üretilir — SSS'teki "WhatsApp'tan Yazın" CTA'sı için (tur sayfasıyla aynı). */
  whatsappUrl?: string | null
}

export default function YachtDetailView({ locale, yacht: source, path, whatsappUrl }: YachtDetailViewProps) {
  const yacht = withYachtDefaults(source, locale)
  const ui = getYachtUi(locale)
  const tourUi = getTourPageUi(locale)
  const images = buildYachtPhotoGridImages(yacht)

  const crumbs = [
    { name: tourUi.breadcrumbHome, url: '/' },
    { name: ui.breadcrumbYachtRental, url: '/yat-kiralama' },
  ]
  if (yacht.locationSlug && yacht.locationTitle) {
    crumbs.push({
      name: yacht.locationTitle,
      url: `/yat-kiralama/${yacht.locationSlug}`,
    })
  }
  crumbs.push({ name: yacht.name, url: path })

  // Yalnızca JSON-LD: görünür breadcrumb satırı kullanıcı isteğiyle kaldırıldı
  // (tur sayfasında da aynısı yapılmıştı). Şema kalıyor — arama sonucundaki
  // kırıntı yolunu o besliyor, sayfada hiçbir şey göstermiyor.
  const breadcrumbSchema = buildBreadcrumbSchema(crumbs)

  const url = absoluteUrl(withLocalePath(locale, path))
  const productSchema = buildTourSchema({
    name: yacht.name,
    description: yacht.shortDescription,
    url,
    image: images[0]?.src,
    price: yacht.priceFrom,
    priceCurrency: yacht.currency,
  })

  const faqPairs = (yacht.faqs ?? [])
    .map((f) => ({ question: f.question?.trim() ?? '', answer: portableTextToPlainText(f.answer) }))
    .filter((f) => f.question && f.answer)
  const faqSchema = faqPairs.length > 0 ? buildFAQSchema(faqPairs) : null

  return (
    <div className="min-h-screen bg-white dark:bg-white">
      <JsonLd data={breadcrumbSchema} />
      <JsonLd data={productSchema} />
      {faqSchema && <JsonLd data={faqSchema} />}
      {images.length > 0 && (
        <div className="relative w-full mb-0">
          <PhotoGrid
            images={images}
            tourTitle={yacht.name}
            heroBadges={yacht.badges}
            locale={locale}
            itemType="yacht"
            itemPath={path}
            tourId={yacht._id}
            tourSlug={yacht.slug}
            tourDescription={yacht.shortDescription}
          />
        </div>
      )}
      {/* Tur detay sayfasıyla aynı düzen ve aralıklar (bkz. tur/[slug]/page.tsx). */}
      <div className="detailPage container mx-auto px-[var(--page-gutter)] pt-6 pb-16 lg:pt-12 max-w-[1360px]">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
          <div className="flex-1 min-w-0 space-y-[var(--detail-section-gap)] sm:space-y-16">
            <YachtHeader
              yacht={yacht}
              locale={locale}
              marinaHref={yacht.marinaInformation?.length ? `#${YACHT_MARINA_ANCHOR}` : null}
            />
            <ScrollReveal>
              <YachtDescription yacht={yacht} locale={locale} />
            </ScrollReveal>
            <ScrollReveal>
              <YachtFeatures
                amenities={yacht.amenities}
                specifications={yacht.specifications}
                technicalSpecs={yacht.technicalSpecs}
                locale={locale}
              />
            </ScrollReveal>
            <ScrollReveal>
              <IncludedNotIncluded included={yacht.included} notIncluded={yacht.notIncluded} tourUi={tourUi} />
            </ScrollReveal>
            <ScrollReveal>
              <YachtRouteSection routes={yacht.routeSuggestions ?? []} locale={locale} />
            </ScrollReveal>
            <ScrollReveal>
              <YachtPolicySections yacht={yacht} locale={locale} />
            </ScrollReveal>
            <ScrollReveal>
              <YachtFAQAccordion items={yacht.faqs ?? []} locale={locale} whatsappUrl={whatsappUrl} />
            </ScrollReveal>
          </div>
          <YachtInquiryExperience yacht={yacht} locale={locale} />
        </div>

        <YachtRelatedSections yacht={yacht} locale={locale} />
      </div>
    </div>
  )
}
