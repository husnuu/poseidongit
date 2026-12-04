import bcrypt from 'bcryptjs'
import { supabase } from '@/lib/supabase'

/**
 * Kullanıcı bulunamadığında da bcrypt çalışsın diye sabit hash: "olmayan e-posta" ile
 * "var olan e-posta + yanlış şifre" aynı sürede döner (admin e-postaları keşfedilemez).
 */
const DUMMY_HASH = '$2b$10$0uR4NVZwd.n5rNWgyl313OkXH.9Q0OHOewGATXtkhlvuqb9v8e65y'

export type AdminCredentialUser = { id: string; email: string }

/**
 * Yönetim paneli hesabı (`admin_users`) e-posta + şifre kontrolü.
 * Admin girişi ve check-in girişi aynı hesapları kullanır.
 * Veritabanı hatasında fırlatır; yanlış bilgide null döner.
 */
export async function verifyAdminCredentials(email: string, password: string): Promise<AdminCredentialUser | null> {
  const em = email.trim().toLowerCase()
  const { data: row, error } = await supabase
    .from('admin_users')
    .select('id, email, password_hash')
    .eq('email', em)
    .maybeSingle()
  if (error) throw new Error(`admin_users: ${error.message}`)

  const hash = row && typeof row.password_hash === 'string' ? row.password_hash : ''
  const id = row && typeof row.id === 'string' ? row.id : ''
  const rowEmail = row && typeof row.email === 'string' ? row.email.trim().toLowerCase() : em
  const matches = bcrypt.compareSync(password, hash || DUMMY_HASH)
  if (!id || !hash || !matches) return null
  return { id, email: rowEmail }
}

/** Admin hesabı hâlâ duruyor mu (silinen hesabın açık check-in oturumu düşsün diye). */
export async function adminUserStillExists(id: string): Promise<AdminCredentialUser | null> {
  const { data, error } = await supabase.from('admin_users').select('id, email').eq('id', id).maybeSingle()
  if (error || !data || typeof data.id !== 'string') return null
  return { id: data.id, email: typeof data.email === 'string' ? data.email.trim().toLowerCase() : '' }
}
