import { headers } from 'next/headers'
import QrTrackApp from '@/components/qrMenu/QrTrackApp'
import { OnboardFrame, OnboardInvalid } from '@/components/onboard/OnboardFrame'
import { QrSetupError, getOrder, toCustomerOrder } from '@/lib/qrMenu/db'
import { pickQrLocale } from '@/lib/qrMenu/locale'
import { authorizeCustomerOrder } from '@/lib/qrMenu/orders'
import { getOnboardSanity } from '@/lib/onboard/sanity'

export const dynamic = 'force-dynamic'

/**
 * Sipariş takip: /onboard/<kod>/siparis/<sipariş id>?k=<gizli anahtar>. Anahtar yalnızca bu
 * siparişi açar; bağlantıyı bilen kişi siparişin durumunu görür, başka hiçbir şey göremez.
 */
export default async function OnboardOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; orderId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ code, orderId }, sp, h] = await Promise.all([params, searchParams, headers()])
  const locale = pickQrLocale(sp.lang, h.get('accept-language'))
  const k = typeof sp.k === 'string' ? sp.k : ''
  try {
    const secret = await authorizeCustomerOrder(orderId, k)
    if (secret.locationCode !== code.toLowerCase()) return <OnboardInvalid locale={locale} orderOf={code} />
    const [order, sanity] = await Promise.all([getOrder(orderId), getOnboardSanity()])
    if (!order) return <OnboardInvalid locale={locale} orderOf={code} />
    return (
      <OnboardFrame locale={locale} code={secret.locationCode} active="orders" logoUrl={sanity.logoUrl}>
        <QrTrackApp code={secret.locationCode} token={k} locale={locale} initial={toCustomerOrder(order)} embedded />
      </OnboardFrame>
    )
  } catch (e) {
    if (e instanceof QrSetupError) console.error('[onboard/siparis] QR menü tabloları yok')
    return <OnboardInvalid locale={locale} orderOf={code} />
  }
}
