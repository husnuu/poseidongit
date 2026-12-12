import { headers } from 'next/headers'
import QrTrackApp from '@/components/qrMenu/QrTrackApp'
import { QrInvalidScreen } from '@/components/qrMenu/QrShell'
import { QrSetupError, getOrder, toCustomerOrder } from '@/lib/qrMenu/db'
import { pickQrLocale } from '@/lib/qrMenu/locale'
import { authorizeCustomerOrder } from '@/lib/qrMenu/orders'

export const dynamic = 'force-dynamic'

/**
 * Sipariş takip: /q/<kod>/takip/<sipariş id>?k=<gizli anahtar>. Anahtar yalnızca bu
 * siparişi açar; bağlantıyı bilen kişi siparişin durumunu görür, başka hiçbir şey göremez.
 */
export default async function QrTrackPage({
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
    if (secret.locationCode !== code.toLowerCase()) return <QrInvalidScreen locale={locale} />
    const order = await getOrder(orderId)
    if (!order) return <QrInvalidScreen locale={locale} />
    return <QrTrackApp code={secret.locationCode} token={k} locale={locale} initial={toCustomerOrder(order)} />
  } catch (e) {
    if (e instanceof QrSetupError) console.error('[q/takip] QR menü tabloları yok')
    return <QrInvalidScreen locale={locale} />
  }
}
