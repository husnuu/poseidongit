import { redirect } from 'next/navigation'
import { onboardOrderPath } from '@/lib/onboard/paths'

export const dynamic = 'force-dynamic'

/** Eski takip bağlantıları: /q/<kod>/takip/<id>?k= → /onboard/<kod>/siparis/<id>?k= */
export default async function QrTrackRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; orderId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ code, orderId }, sp] = await Promise.all([params, searchParams])
  const k = typeof sp.k === 'string' ? sp.k : ''
  redirect(onboardOrderPath(code.toLowerCase(), orderId, k, sp.lang === 'en' ? 'en' : null))
}
