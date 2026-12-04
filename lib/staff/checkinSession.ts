import { SignJWT, jwtVerify } from 'jose'
import { verifyAdminSessionFromRequest } from '@/lib/adminSession'
import { isStaffTokenStillValid } from '@/lib/staff/staffUsers'
import { adminUserStillExists } from '@/lib/adminCredentials'

/**
 * Check-in paneli (/checkin) oturumu — admin, biletçi ve ekip oturumlarından bağımsız çerez.
 * Secret bilerek ADMIN_JWT_SECRET'e düşmez: admin doğrulaması rol bakmadığı için aynı
 * anahtarla imzalanmış check-in token'ı admin paneline girebilirdi.
 */
export const CHECKIN_SESSION_COOKIE = 'pb_checkin_session'
export const CHECKIN_SESSION_MAX_AGE_SEC = 60 * 60 * 14 // bir vardiya

const JWT_ALG = 'HS256'

function checkinSecret(): Uint8Array | null {
  const s = process.env.CHECKIN_JWT_SECRET?.trim() || process.env.AGENT_JWT_SECRET?.trim()
  return s && s.length >= 24 ? new TextEncoder().encode(s) : null
}

export function isCheckinSessionConfigured(): boolean {
  return checkinSecret() !== null
}

/**
 * `id`: Personel'deki check-in hesabı. `adminId`: yönetim paneli hesabıyla (admin_users) girildi.
 * İkisi de her istekte yeniden kontrol edilir; pasife alınan / silinen hesabın oturumu düşer.
 */
export async function signCheckinSessionToken(user: {
  id: string | null
  name: string
  email: string
  adminId?: string | null
}): Promise<string> {
  const secret = checkinSecret()
  if (!secret) throw new Error('CHECKIN_JWT_SECRET (veya AGENT_JWT_SECRET) tanımlı olmalı (en az 24 karakter).')
  return new SignJWT({
    role: 'checkin',
    name: user.name,
    email: user.email,
    ...(user.id && { uid: user.id }),
    ...(user.adminId && { aid: user.adminId }),
  })
    .setProtectedHeader({ alg: JWT_ALG })
    .setSubject('checkin')
    .setIssuedAt()
    .setExpirationTime(`${CHECKIN_SESSION_MAX_AGE_SEC}s`)
    .sign(secret)
}

export function checkinSessionCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSec,
  }
}

export type CheckinIdentity = { userId: string | null; name: string; email: string; isAdmin: boolean }

function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get('cookie')
  if (!raw) return null
  for (const seg of raw.split(';')) {
    const part = seg.trim()
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    if (part.slice(0, eq).trim() !== name) continue
    const value = part.slice(eq + 1).trim()
    if (value) return decodeURIComponent(value)
  }
  return null
}

export async function verifyCheckinToken(token: string | null | undefined): Promise<CheckinIdentity | null> {
  const secret = checkinSecret()
  if (!secret || !token) return null
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [JWT_ALG] })
    if (payload.role !== 'checkin') return null
    const name = typeof payload.name === 'string' ? payload.name : 'Check-in'
    const email = typeof payload.email === 'string' ? payload.email : ''
    const uid = typeof payload.uid === 'string' && payload.uid ? payload.uid : null
    if (uid) {
      const user = await isStaffTokenStillValid(uid, 'checkin', typeof payload.iat === 'number' ? payload.iat : undefined)
      if (!user) return null
      return { userId: user.id, name: user.name, email: user.email, isAdmin: false }
    }
    const aid = typeof payload.aid === 'string' && payload.aid ? payload.aid : null
    if (aid) {
      const admin = await adminUserStillExists(aid)
      if (!admin) return null
      return { userId: null, name: admin.email || name, email: admin.email || email, isAdmin: false }
    }
    return { userId: null, name, email, isAdmin: false }
  } catch {
    return null
  }
}

/** Check-in görevlisi veya oturumu açık admin. */
export async function getCheckinFromRequest(request: Request): Promise<CheckinIdentity | null> {
  const staff = await verifyCheckinToken(readCookie(request, CHECKIN_SESSION_COOKIE))
  if (staff) return staff
  const admin = await verifyAdminSessionFromRequest(request).catch(() => null)
  if (admin) return { userId: null, name: admin.email, email: admin.email, isAdmin: true }
  return null
}
