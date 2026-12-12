import { headers } from 'next/headers'
import OnboardApp from '@/components/onboard/OnboardApp'
import { pickQrLocale } from '@/lib/qrMenu/locale'
import { getQrMenuCards } from '@/lib/qrMenu/menu'
import { loadOnboardContent } from '@/lib/onboard/content'
import { buildLive } from '@/lib/onboard/live'
import { firstParam } from '@/lib/onboard/page'
import { isOnboardView } from '@/lib/onboard/paths'

export const dynamic = 'force-dynamic'

/**
 * Poseidon Onboard — genel QR kod (konumsuz). Tur programı, koylar, tekne rehberi, Wi-Fi,
 * yardım ve değerlendirme açık; sipariş ve concierge için konum QR kodu gerekir.
 */
export default async function OnboardGeneralPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, h] = await Promise.all([searchParams, headers()])
  const locale = pickQrLocale(sp.lang, h.get('accept-language'))
  const { content } = await loadOnboardContent()
  const [live, menuItems] = await Promise.all([buildLive(content.standard, null), getQrMenuCards(locale)])
  const v = firstParam(sp.v)
  return (
    <OnboardApp
      locale={locale}
      code={null}
      location={null}
      content={content}
      initialLive={live}
      menuItems={menuItems}
      conciergeServices={[]}
      initialView={isOnboardView(v) ? v : 'home'}
      initialCove={firstParam(sp.koy) ?? null}
      paymentFailed={false}
    />
  )
}
