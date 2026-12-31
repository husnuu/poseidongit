import TourDescriptionExpandable from '@/components/TourDescriptionExpandable'
import { buildYachtDetailBlocks } from '@/lib/yachtDetailContent'
import type { YachtRentalDocument } from '@/lib/yachtTypes'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'

export default function YachtDescription({ yacht, locale = 'tr' }: { yacht: YachtRentalDocument; locale?: SiteLocale }) {
  const blocks = buildYachtDetailBlocks(yacht)
  if (!blocks.length) return null
  const ui = getYachtUi(locale)
  return (
    <TourDescriptionExpandable
      description={blocks}
      locale={locale}
      heading={ui.descriptionHeading}
      showMoreLabel={ui.descriptionShowMore}
    />
  )
}
