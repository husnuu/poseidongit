import { redirect } from 'next/navigation'
import { onboardPath } from '@/lib/onboard/paths'

export const dynamic = 'force-dynamic'

/**
 * Basılı QR kodların kısa adresi: /q/<kod> → Poseidon Onboard (/onboard/<kod>). Dil (?lang) ve
 * bankadan dönüşteki "ödeme başarısız" bilgisi korunur.
 */
export default async function QrShortLink({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams])
  const lang = sp.lang === 'en' || sp.lang === 'tr' ? sp.lang : null
  const failed = sp.odeme === 'basarisiz'
  redirect(onboardPath(code.toLowerCase(), { view: failed ? 'menu' : undefined, lang, extra: failed ? { odeme: 'basarisiz' } : undefined }))
}
