import { supabase } from '@/lib/supabase'
import type { StaffBookingRow } from '@/lib/staff/bookingMoney'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHORT_RE = /^[0-9a-f]{8}$/i

/**
 * QR içeriği bilet linkidir (/api/voucher/access?bookingId=…&token=…). Elle girişte
 * rezervasyon kodu (MB-…), UUID veya e-postadaki 8 haneli kısa kod da olabilir.
 */
export function extractBookingCode(raw: string): string {
  const s = raw.trim()
  if (!s) return s
  try {
    const url = new URL(s)
    const fromQuery = url.searchParams.get('bookingId')
    if (fromQuery) return fromQuery.trim()
    // /bilet/<id> gibi yol tabanlı linkler
    const last = url.pathname.split('/').filter(Boolean).pop()
    if (last && UUID_RE.test(last)) return last
  } catch {
    // düz metin
  }
  return s.replace(/^#/, '')
}

export async function findBookingByCode(rawCode: string): Promise<StaffBookingRow | null> {
  const code = extractBookingCode(rawCode)
  if (!code) return null
  if (UUID_RE.test(code)) {
    const { data } = await supabase.from('bookings').select('*').eq('id', code.toLowerCase()).maybeSingle()
    if (data) return data as StaffBookingRow
  }
  const { data: byRef } = await supabase.from('bookings').select('*').eq('reference', code.toUpperCase()).maybeSingle()
  if (byRef) return byRef as StaffBookingRow
  if (SHORT_RE.test(code)) {
    // E-postadaki kısa kod = UUID'nin ilk 8 hanesi → aralık sorgusu.
    const p = code.toLowerCase()
    const { data } = await supabase
      .from('bookings')
      .select('*')
      .gte('id', `${p}-0000-0000-0000-000000000000`)
      .lte('id', `${p}-ffff-ffff-ffff-ffffffffffff`)
      .limit(2)
    if (data && data.length === 1) return data[0] as StaffBookingRow
  }
  return null
}

export async function getBookingRowById(id: string): Promise<StaffBookingRow | null> {
  if (!UUID_RE.test(id)) return null
  const { data } = await supabase.from('bookings').select('*').eq('id', id).maybeSingle()
  return (data as StaffBookingRow | null) ?? null
}

/** Check-in sütunları yoksa (SQL çalıştırılmadı) kullanıcıya anlaşılır hata. */
export function isMissingCheckinColumn(message: string | undefined): boolean {
  return /could not find the '(checked_in_by|balance_collected_[a-z]+)' column|column .*(checked_in_by|balance_collected).* does not exist/i.test(
    message ?? ''
  )
}
