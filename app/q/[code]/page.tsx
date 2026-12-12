import { headers } from 'next/headers'
import QrOrderApp from '@/components/qrMenu/QrOrderApp'
import { QrInvalidScreen } from '@/components/qrMenu/QrShell'
import { locationDisplayName } from '@/lib/qrMenu/config'
import { QrSetupError, getLocationByCode, getSoldOutIds } from '@/lib/qrMenu/db'
import { pickQrLocale } from '@/lib/qrMenu/locale'
import { getQrMenuCards } from '@/lib/qrMenu/menu'
import { orderingState } from '@/lib/qrMenu/orders'

export const dynamic = 'force-dynamic'

/**
 * QR menü: müşteri masadaki / yataktaki kodu okutunca burası açılır. Konum koddan gelir,
 * müşteri değiştiremez. Uygulama, üyelik veya giriş yok.
 */
export default async function QrMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ code }, sp, h] = await Promise.all([params, searchParams, headers()])
  const locale = pickQrLocale(sp.lang, h.get('accept-language'))

  let location = null
  try {
    location = await getLocationByCode(code.toLowerCase())
  } catch (e) {
    if (!(e instanceof QrSetupError)) throw e
    console.error('[q] QR menü tabloları yok — docs/supabase-qr-menu.sql çalıştırılmalı')
  }
  if (!location || !location.isActive) return <QrInvalidScreen locale={locale} />

  const [state, soldOut, items] = await Promise.all([orderingState(location), getSoldOutIds(), getQrMenuCards(locale)])

  return (
    <QrOrderApp
      code={location.code}
      locale={locale}
      locationName={locationDisplayName(location)}
      items={items}
      soldOutIds={Array.from(soldOut)}
      initialOpen={state.open}
      closedMessage={state.message}
      paymentFailed={sp.odeme === 'basarisiz'}
    />
  )
}
