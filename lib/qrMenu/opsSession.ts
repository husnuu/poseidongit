import { SignJWT, jwtVerify } from 'jose'
import { verifyAdminSessionFromRequest } from '@/lib/adminSession'
import { adminUserStillExists } from '@/lib/adminCredentials'
import { isStaffTokenStillValid } from '@/lib/staff/staffUsers'
import type { QrOpsRole } from './config'
import type { QrActor } from './types'

/**
 * Bar / mutfak / servis ekranı (/siparis) oturumu. Admin, biletçi ve check-in çerezlerinden
 * ayrı. Anahtar bilerek ADMIN_JWT_SECRET'e düşmez (admin doğrulaması rol bakmadığı için bu
 * çerez admin paneline giremesin).
 */
export const QR_OPS_COOKIE = 'pb_qrops_session'
export const QR_OPS_MAX_AGE_SEC = 60 * 60 * 14 // bir vardiya

const JWT_ALG = 'HS256'

function opsSecret(): Uint8Array | null {
  const s =
    process.env.QR_OPS_JWT_SECRET?.trim() || process.env.CHECKIN_JWT_SECRET?.trim() || process.env.AGENT_JWT_SECRET?.trim()
  return s && s.length >= 24 ? new TextEncoder().encode(s) : null
}

export function isQrOpsSessionConfigured(): boolean {
  return opsSecret() !== null
}

export type QrOpsIdentity = {
  role: QrOpsRole
  name: string
  email: string
  userId: string | null
  adminId: string | null
}

export async function signQrOpsToken(identity: QrOpsIdentity): Promise<string> {
  const secret = opsSecret()
  if (!secret) throw new Error('QR_OPS_JWT_SECRET (veya CHECKIN_JWT_SECRET) tanımlı olmalı (en az 24 karakter).')
  return new SignJWT({
    kind: 'qrops',
    role: identity.role,
    name: identity.name,
    email: identity.email,
    ...(identity.userId && { uid: identity.userId }),
    ...(identity.adminId && { aid: identity.adminId }),
  })
    .setProtectedHeader({ alg: JWT_ALG })
    .setSubject('qrops')
    .setIssuedAt()
    .setExpirationTime(`${QR_OPS_MAX_AGE_SEC}s`)
    .sign(secret)
}

export function qrOpsCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSec,
  }
}

function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get('cookie')
  if (!raw) return null
  for (const seg of raw.split(';')) {
    const part = seg.trim()
    const eq = part.indexOf('=')
    if (eq <= 0 || part.slice(0, eq).trim() !== name) continue
    const value = part.slice(eq + 1).trim()
    if (value) return decodeURIComponent(value)
  }
  return null
}

const ROLES = new Set<QrOpsRole>(['bar', 'kitchen', 'service', 'manager'])

/** Her istekte hesap yeniden kontrol edilir: pasife alınan / şifresi değişen personelin oturumu düşer. */
export async function verifyQrOpsToken(token: string | null | undefined): Promise<QrOpsIdentity | null> {
  const secret = opsSecret()
  if (!secret || !token) return null
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [JWT_ALG] })
    if (payload.kind !== 'qrops' || typeof payload.role !== 'string' || !ROLES.has(payload.role as QrOpsRole)) return null
    const role = payload.role as QrOpsRole
    const uid = typeof payload.uid === 'string' && payload.uid ? payload.uid : null
    const aid = typeof payload.aid === 'string' && payload.aid ? payload.aid : null
    if (role === 'manager') {
      if (!aid) return null
      const admin = await adminUserStillExists(aid)
      if (!admin) return null
      return { role, name: admin.email, email: admin.email, userId: null, adminId: admin.id }
    }
    if (!uid) return null
    const user = await isStaffTokenStillValid(uid, role, typeof payload.iat === 'number' ? payload.iat : undefined)
    if (!user) return null
    return { role, name: user.name, email: user.email, userId: user.id, adminId: null }
  } catch {
    return null
  }
}

/** /siparis ekranı oturumu ya da açık yönetim paneli oturumu (yönetici yetkisiyle). */
export async function getQrOpsFromRequest(request: Request): Promise<QrOpsIdentity | null> {
  const staff = await verifyQrOpsToken(readCookie(request, QR_OPS_COOKIE))
  if (staff) return staff
  const admin = await verifyAdminSessionFromRequest(request).catch(() => null)
  if (admin) return { role: 'manager', name: admin.email, email: admin.email, userId: null, adminId: admin.sub }
  return null
}

export function opsActor(identity: QrOpsIdentity): QrActor {
  return {
    type: identity.role === 'manager' ? 'admin' : 'staff',
    id: identity.userId ?? identity.adminId,
    name: identity.name,
    role: identity.role,
  }
}
