import bcrypt from 'bcryptjs'
import { supabase } from '@/lib/supabase'

/**
 * Personel hesapları (biletçi + check-in). Admin panelindeki "Personel" sayfasından
 * yönetilir; tablo docs/supabase-biletci-checkin.sql ile oluşturulur.
 */
export const STAFF_ROLES = ['ticketer', 'checkin'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  ticketer: 'Biletçi',
  checkin: 'Check-in',
}

const COLUMNS = 'id, created_at, role, name, email, is_active, password_changed_at, last_login_at'

/** password_hash bilerek yok — yalnızca giriş akışı okur. */
export type StaffUser = {
  id: string
  createdAt: string
  role: StaffRole
  name: string
  email: string
  isActive: boolean
  passwordChangedAt: string
  lastLoginAt: string | null
}

export function isStaffRole(v: unknown): v is StaffRole {
  return typeof v === 'string' && (STAFF_ROLES as readonly string[]).includes(v)
}

function toUser(row: Record<string, unknown>): StaffUser {
  return {
    id: String(row.id),
    createdAt: String(row.created_at ?? ''),
    role: isStaffRole(row.role) ? row.role : 'ticketer',
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    isActive: row.is_active === true,
    passwordChangedAt: String(row.password_changed_at ?? ''),
    lastLoginAt: typeof row.last_login_at === 'string' ? row.last_login_at : null,
  }
}

/** Tablo henüz oluşturulmadıysa (SQL çalıştırılmadı) Supabase bu hatayı verir. */
export function isMissingStaffTable(message: string | undefined): boolean {
  const m = (message ?? '').toLowerCase()
  return m.includes('staff_users') && (m.includes('does not exist') || m.includes('could not find'))
}

export async function listStaffUsers(): Promise<StaffUser[]> {
  const { data, error } = await supabase
    .from('staff_users')
    .select(COLUMNS)
    .order('created_at', { ascending: true })
  if (error) throw new Error(`Supabase staff_users query failed: ${error.message}`)
  return (data ?? []).map((r) => toUser(r as Record<string, unknown>))
}

export async function getStaffUserById(id: string): Promise<StaffUser | null> {
  const { data, error } = await supabase.from('staff_users').select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new Error(`Supabase staff_users query failed: ${error.message}`)
  return data ? toUser(data as Record<string, unknown>) : null
}

/** Kullanıcı yoksa da bcrypt çalışsın: yanıt süresi e-postanın kayıtlı olup olmadığını ele vermesin. */
const DUMMY_HASH = '$2b$10$0uR4NVZwd.n5rNWgyl313OkXH.9Q0OHOewGATXtkhlvuqb9v8e65y'

/**
 * E-posta + şifre + rol ile giriş. Tablo yoksa `null` döner (çağıran env tabanlı
 * eski girişe düşebilir); şifre yanlışsa veya hesap pasifse de `null`.
 */
export async function verifyStaffLogin(
  email: string,
  password: string,
  role: StaffRole
): Promise<{ user: StaffUser | null; tableMissing: boolean }> {
  const em = email.trim().toLowerCase()
  const { data, error } = await supabase
    .from('staff_users')
    .select(`${COLUMNS}, password_hash`)
    .eq('email', em)
    .maybeSingle()
  if (error) {
    if (isMissingStaffTable(error.message)) return { user: null, tableMissing: true }
    throw new Error(`Supabase staff_users query failed: ${error.message}`)
  }
  const row = data as (Record<string, unknown> & { password_hash?: string }) | null
  const ok = await bcrypt.compare(password, row?.password_hash || DUMMY_HASH)
  if (!row || !ok) return { user: null, tableMissing: false }
  const user = toUser(row)
  if (!user.isActive || user.role !== role) return { user: null, tableMissing: false }
  await supabase.from('staff_users').update({ last_login_at: new Date().toISOString() }).eq('id', user.id)
  return { user, tableMissing: false }
}

export const STAFF_PASSWORD_MIN = 8

export async function createStaffUser(input: {
  role: StaffRole
  name: string
  email: string
  password: string
}): Promise<StaffUser> {
  const { data, error } = await supabase
    .from('staff_users')
    .insert({
      role: input.role,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password_hash: await bcrypt.hash(input.password, 10),
    })
    .select(COLUMNS)
    .single()
  if (error) {
    if (/duplicate|unique/i.test(error.message)) throw new Error('Bu e-posta ile kayıtlı bir hesap var.')
    throw new Error(`Supabase staff_users insert failed: ${error.message}`)
  }
  return toUser(data as Record<string, unknown>)
}

export async function updateStaffUser(
  id: string,
  patch: { name?: string; isActive?: boolean; password?: string; role?: StaffRole }
): Promise<StaffUser | null> {
  const update: Record<string, unknown> = {}
  if (patch.name !== undefined) update.name = patch.name.trim()
  if (patch.isActive !== undefined) update.is_active = patch.isActive
  if (patch.role !== undefined) update.role = patch.role
  if (patch.password !== undefined) {
    update.password_hash = await bcrypt.hash(patch.password, 10)
    update.password_changed_at = new Date().toISOString()
  }
  if (Object.keys(update).length === 0) return getStaffUserById(id)
  const { data, error } = await supabase.from('staff_users').update(update).eq('id', id).select(COLUMNS).maybeSingle()
  if (error) throw new Error(`Supabase staff_users update failed: ${error.message}`)
  return data ? toUser(data as Record<string, unknown>) : null
}

/**
 * Token hâlâ geçerli mi: hesap aktif ve token şifre değişikliğinden sonra mı imzalanmış.
 * Pasife alınan personelin açık oturumu bir sonraki istekte düşer.
 */
export async function isStaffTokenStillValid(userId: string, role: StaffRole, issuedAtSec?: number): Promise<StaffUser | null> {
  const user = await getStaffUserById(userId).catch(() => null)
  if (!user || !user.isActive || user.role !== role) return null
  const changedAtSec = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000)
  if (typeof issuedAtSec === 'number' && Number.isFinite(changedAtSec) && issuedAtSec < changedAtSec) return null
  return user
}
