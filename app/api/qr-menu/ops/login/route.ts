/**
 * POST /api/qr-menu/ops/login { email, password } — bar / mutfak / servis ekranı (/siparis).
 * Personel sayfasında açılan Bar, Mutfak, Servis hesapları kendi rolüyle; yönetim paneli
 * hesapları (admin_users) "Yönetici" olarak girer (tüm istasyonlar + elle durum değiştirme).
 */
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { rateLimitResponse } from '@/lib/rateLimit'
import { verifyAdminCredentials } from '@/lib/adminCredentials'
import { verifyStaffLoginAnyRole } from '@/lib/staff/staffUsers'
import {
  QR_OPS_COOKIE,
  QR_OPS_MAX_AGE_SEC,
  isQrOpsSessionConfigured,
  qrOpsCookieOptions,
  signQrOpsToken,
  type QrOpsIdentity,
} from '@/lib/qrMenu/opsSession'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'adminLogin')
  if (limited) return limited
  if (!isQrOpsSessionConfigured()) {
    return NextResponse.json({ error: 'Sipariş ekranı girişi sunucuda yapılandırılmamış (QR_OPS_JWT_SECRET).' }, { status: 503 })
  }
  let body: Record<string, unknown> = {}
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!email || !password) return NextResponse.json({ error: 'E-posta ve şifre gerekli.' }, { status: 400 })

  let identity: QrOpsIdentity | null = null
  try {
    const admin = await verifyAdminCredentials(email, password)
    if (admin) identity = { role: 'manager', name: admin.email, email: admin.email, userId: null, adminId: admin.id }
  } catch (e) {
    console.error('[qr-ops/login] admin_users kontrolü başarısız', e)
  }
  if (!identity) {
    try {
      const staff = await verifyStaffLoginAnyRole(email, password, ['bar', 'kitchen', 'service'])
      if (staff && (staff.role === 'bar' || staff.role === 'kitchen' || staff.role === 'service')) {
        identity = { role: staff.role, name: staff.name, email: staff.email, userId: staff.id, adminId: null }
      }
    } catch (e) {
      console.error('[qr-ops/login] staff_users kontrolü başarısız', e)
    }
  }
  if (!identity) return NextResponse.json({ error: 'E-posta veya şifre hatalı.' }, { status: 401 })

  const jar = await cookies()
  jar.set(QR_OPS_COOKIE, await signQrOpsToken(identity), qrOpsCookieOptions(QR_OPS_MAX_AGE_SEC))
  return NextResponse.json({ ok: true, role: identity.role, name: identity.name })
}
