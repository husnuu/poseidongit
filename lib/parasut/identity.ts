import { supabase } from '@/lib/supabase'
import { isParasutConfigured } from './config'
import { isMissingTable } from './errors'
import { open, seal } from './secretBox'
import { isValidTckn, normalizeTckn } from './tckn'

const TABLE = 'booking_invoice_identity'

export type IdentityInput = { kind: 'keep' } | { kind: 'clear' } | { kind: 'set'; tckn: string } | { kind: 'invalid' }

/** İstek gövdesindeki `invoiceTckn`: yoksa dokunma, boşsa sil, doluysa doğrula. */
export function parseIdentityInput(value: unknown): IdentityInput {
  if (value === undefined || value === null) return { kind: 'keep' }
  if (typeof value !== 'string') return { kind: 'invalid' }
  if (!value.trim()) return { kind: 'clear' }
  const tckn = normalizeTckn(value)
  return isValidTckn(tckn) ? { kind: 'set', tckn } : { kind: 'invalid' }
}

/** Müşterinin fatura tercihini yazar. Hata ödemeyi asla durdurmaz. */
export async function saveIdentity(bookingId: string, input: IdentityInput): Promise<void> {
  if (!isParasutConfigured() || (input.kind !== 'set' && input.kind !== 'clear')) return
  try {
    const { error } =
      input.kind === 'set'
        ? await supabase
            .from(TABLE)
            .upsert(
              { booking_id: bookingId, tckn_enc: seal(input.tckn), created_at: new Date().toISOString() },
              { onConflict: 'booking_id' }
            )
        : await supabase.from(TABLE).delete().eq('booking_id', bookingId)
    if (error) console.error('[parasut] fatura tercihi yazılamadı', { bookingId, message: error.message })
  } catch (err) {
    console.error('[parasut] fatura tercihi yazılamadı', { bookingId, message: err instanceof Error ? err.message : String(err) })
  }
}

/** `unreadable`: kayıt var ama çözülemiyor (client secret değişmiş). */
export async function readIdentity(bookingId: string): Promise<{ tckn: string | null; unreadable: boolean }> {
  const { data, error } = await supabase.from(TABLE).select('tckn_enc').eq('booking_id', bookingId).maybeSingle()
  if (error) throw new Error(error.message)
  const sealed = (data as { tckn_enc?: string } | null)?.tckn_enc
  if (!sealed) return { tckn: null, unreadable: false }
  const tckn = open(sealed)
  return { tckn, unreadable: !tckn }
}

export async function deleteIdentity(bookingId: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('booking_id', bookingId)
  if (error) console.error('[parasut] kimlik kaydı silinemedi', { bookingId, message: error.message })
}

/** Ödemesi tamamlanmamış rezervasyonlardan kalan numaraları 30 gün sonra siler. */
export async function purgeOldIdentities(): Promise<number> {
  const before = new Date(Date.now() - 30 * 24 * 3600_000).toISOString()
  const { data, error } = await supabase.from(TABLE).select('booking_id').lt('created_at', before).limit(200)
  if (error) throw new Error(error.message)
  const ids = ((data ?? []) as { booking_id: string }[]).map((r) => r.booking_id)
  if (!ids.length) return 0
  const { data: waiting, error: waitingError } = await supabase
    .from('booking_invoices')
    .select('booking_id')
    .in('booking_id', ids)
    .in('status', ['queued', 'processing', 'error', 'needs_review'])
  if (waitingError) throw new Error(waitingError.message)
  const keep = new Set(((waiting ?? []) as { booking_id: string }[]).map((r) => r.booking_id))
  const drop = ids.filter((id) => !keep.has(id))
  if (!drop.length) return 0
  const { error: deleteError } = await supabase.from(TABLE).delete().in('booking_id', drop)
  if (deleteError) throw new Error(deleteError.message)
  return drop.length
}

let available: { value: boolean; until: number } | null = null

/** T.C. kimlik alanı yalnızca anahtarlar tanımlı ve tablo kuruluysa gösterilir. */
export async function isIdentityFieldAvailable(): Promise<boolean> {
  if (!isParasutConfigured()) return false
  if (available && available.until > Date.now()) return available.value
  const { error } = await supabase.from(TABLE).select('booking_id').limit(1)
  if (error && !isMissingTable(error)) console.error('[parasut] fatura tablosu okunamadı', { message: error.message })
  available = { value: !error, until: Date.now() + 60_000 }
  return available.value
}
