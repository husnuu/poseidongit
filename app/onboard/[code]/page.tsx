import { headers } from 'next/headers'
import OnboardApp from '@/components/onboard/OnboardApp'
import { OnboardInvalid } from '@/components/onboard/OnboardFrame'
import { pickQrLocale } from '@/lib/qrMenu/locale'
import { getQrMenuCards } from '@/lib/qrMenu/menu'
import { servicesForSection } from '@/lib/onboard/config'
import { loadOnboardContent } from '@/lib/onboard/content'
import { buildLive, findLocation } from '@/lib/onboard/live'
import { firstParam, toPortalLocation } from '@/lib/onboard/page'
import { isOnboardView } from '@/lib/onboard/paths'

export const dynamic = 'force-dynamic'

/**
 * Poseidon Onboard — konum QR kodu (masa / loca / yatak). Konum koddan gelir, misafir değiştiremez;
 * sipariş ve concierge talepleri bu konuma bağlanır.
 */
export default async function OnboardLocationPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ code }, sp, h] = await Promise.all([params, searchParams, headers()])
  const locale = pickQrLocale(sp.lang, h.get('accept-language'))
  const location = await findLocation(code)
  if (!location) return <OnboardInvalid locale={locale} />

  const { content, concierge } = await loadOnboardContent()
  const [live, menuItems] = await Promise.all([buildLive(content.standard, location), getQrMenuCards(locale)])
  const v = firstParam(sp.v)
  return (
    <OnboardApp
      locale={locale}
      code={location.code}
      location={toPortalLocation(location)}
      content={content}
      initialLive={live}
      menuItems={menuItems}
      conciergeServices={servicesForSection(concierge, location.section)}
      initialView={isOnboardView(v) ? v : 'home'}
      initialCove={firstParam(sp.koy) ?? null}
      paymentFailed={firstParam(sp.odeme) === 'basarisiz'}
    />
  )
}
