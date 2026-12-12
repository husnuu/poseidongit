import { verifyAdminSessionFromRequest } from '@/lib/adminSession'
import { authorizeAdmin } from '@/lib/adminAuthServer'
import type { QrActor } from './types'

/**
 * QR menü yönetim uçları: yalnızca yönetim paneli hesapları. İşlemi yapan kişinin e-postası
 * sipariş geçmişine yazılır (eski ADMIN_TOKEN ile gelen istek "Yönetici" olarak kaydedilir).
 */
export async function qrAdminActor(request: Request): Promise<QrActor | null> {
  const session = await verifyAdminSessionFromRequest(request).catch(() => null)
  if (session) return { type: 'admin', id: session.sub, name: session.email, role: 'admin' }
  if (await authorizeAdmin(request)) return { type: 'admin', id: null, name: 'Yönetici', role: 'admin' }
  return null
}
