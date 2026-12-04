import { normalizeAdditionalTravelersFromStorage } from '@/lib/bookingAdditionalTravelers'
import { normalizeMealPreferenceColumn, paxCountFromRow, type SupabaseBookingRow } from '@/lib/bookingsSupabase'
import { extractMealPreferenceCountsFromBookingLike } from '@/lib/mealPreferenceCounts'

/** Biletçi/check-in alanları (docs/supabase-biletci-checkin.sql). */
export type StaffBookingRow = SupabaseBookingRow & {
  agent_id?: string | null
  agent_name?: string | null
  agent_email?: string | null
  payment_cash?: number | string | null
  payment_card?: number | string | null
  checked_in_by?: string | null
  balance_collected_cash?: number | string | null
  balance_collected_card?: number | string | null
  balance_collected_at?: string | null
  balance_collected_by?: string | null
  partner_id?: string | null
}

/** Satış kanalı: web sitesi, biletçi, ya da admin panelinden manuel giriş. */
export type SaleChannel = 'web' | 'ticketer' | 'office'

export const SALE_CHANNEL_LABELS: Record<SaleChannel, string> = {
  web: 'Web',
  ticketer: 'Biletçi',
  office: 'Ofis / Admin',
}

const ACTIVE = new Set(['paid', 'confirmed'])

function num(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) ? Math.max(0, n) : 0
}

export function saleChannelOf(row: StaffBookingRow): SaleChannel {
  if (row.agent_id || row.agent_name?.trim() || row.agent_email?.trim()) return 'ticketer'
  if (row.source === 'manual' || row.created_by_admin) return 'office'
  return 'web'
}

export type BookingMoney = {
  channel: SaleChannel
  sellerName: string
  total: number
  /** Web: online (kart) ödenen kapora/tutar. */
  paidOnline: number
  /** Biletçi: satışta nakit. */
  paidCash: number
  /** Biletçi: satışta kart. */
  paidCard: number
  /** Ofis/admin: ödendi işaretli manuel kayıt (yöntemi bilinmiyor). */
  paidOther: number
  collectedCash: number
  collectedCard: number
  /** Toplam alınan (satış + biniş). */
  paidTotal: number
  /** Kalan (tahsil edilmesi gereken). */
  balance: number
  /** Satışta tamamı alınmadı, kapora alındı. */
  isDeposit: boolean
}

/**
 * Bir rezervasyonun para dökümü. Kural:
 * - Biletçi: satışta nakit + kart (payment_cash/payment_card).
 * - Web/Ofis: ödendi/onaylı ise paid_now (yoksa tamamı); beklemede ise 0.
 * - Binişte tahsil edilen kalan her kanalda ayrıca eklenir.
 */
export function bookingMoney(row: StaffBookingRow): BookingMoney {
  const channel = saleChannelOf(row)
  const total = num(row.total_price)
  const active = ACTIVE.has(String(row.status ?? ''))
  let paidOnline = 0
  let paidCash = 0
  let paidCard = 0
  let paidOther = 0
  if (channel === 'ticketer') {
    paidCash = num(row.payment_cash)
    paidCard = num(row.payment_card)
  } else if (active) {
    const paidNow = row.paid_now == null ? total : num(row.paid_now)
    // Ofis kaydında yöntem girilmişse onu kullan.
    if (channel === 'office' && (num(row.payment_cash) > 0 || num(row.payment_card) > 0)) {
      paidCash = num(row.payment_cash)
      paidCard = num(row.payment_card)
    } else if (channel === 'web') {
      paidOnline = Math.min(total || paidNow, paidNow)
    } else {
      paidOther = Math.min(total || paidNow, paidNow)
    }
  }
  const atSale = paidOnline + paidCash + paidCard + paidOther
  const collectedCash = num(row.balance_collected_cash)
  const collectedCard = num(row.balance_collected_card)
  const paidTotal = atSale + collectedCash + collectedCard
  const balance = Math.max(0, Math.round((total - paidTotal) * 100) / 100)
  const sellerName =
    channel === 'ticketer'
      ? row.agent_name?.trim() || row.agent_email?.trim() || 'Biletçi'
      : SALE_CHANNEL_LABELS[channel]
  return {
    channel,
    sellerName,
    total,
    paidOnline,
    paidCash,
    paidCard,
    paidOther,
    collectedCash,
    collectedCard,
    paidTotal,
    balance,
    isDeposit: atSale > 0 && atSale < total,
  }
}

export type MealCount = { key: string; label: string; count: number }

function mealKey(key: string, label: string): string {
  return (key || label).trim().toLocaleLowerCase('tr-TR')
}

/** Rezervasyondaki menü dağılımı (Balık ×2, Tavuk ×1 …). Etiketler kırpılır. */
export function mealCountsOfRow(row: StaffBookingRow): MealCount[] {
  const list = extractMealPreferenceCountsFromBookingLike({
    counts: {
      adult: Number(row.adult_count ?? 0),
      child: Number(row.child_count ?? 0),
      infant: Number(row.infant_count ?? 0),
    },
    mealPreference: normalizeMealPreferenceColumn(row.meal_preference),
    additionalTravelers: normalizeAdditionalTravelersFromStorage(row.additional_travelers),
  })
  return list.map((m) => ({ key: mealKey(m.key, m.label), label: m.label.trim(), count: m.count }))
}

/** Menü sayımlarını anahtar bazında toplar (farklı turlardaki aynı "balık" seçeneği birleşir). */
export function addMealCounts(target: Map<string, MealCount>, counts: MealCount[]): void {
  for (const c of counts) {
    const cur = target.get(c.key)
    if (cur) cur.count += c.count
    else target.set(c.key, { ...c })
  }
}

export function sortedMeals(map: Map<string, MealCount>): MealCount[] {
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'))
}

/** Check-in ekranında ve listelerde kullanılan rezervasyon özeti. */
export type StaffBookingView = {
  id: string
  reference: string
  status: string
  date: string
  time: string | null
  tourId: string
  tourTitle: string
  className: string
  firstClassLocas: string[]
  customerName: string
  phone: string
  email: string
  counts: { adult: number; child: number; infant: number }
  pax: number
  meals: MealCount[]
  money: BookingMoney
  checkedInAt: string | null
  checkedInBy: string | null
  createdAt: string | null
  note: string | null
}

export function toStaffBookingView(row: StaffBookingRow): StaffBookingView {
  const locas = Array.isArray(row.first_class_locas)
    ? row.first_class_locas.filter((x): x is string => typeof x === 'string')
    : row.first_class_loca
      ? [row.first_class_loca]
      : []
  return {
    id: row.id,
    reference: (typeof row.reference === 'string' && row.reference.trim()) || row.id.slice(0, 8).toUpperCase(),
    status: String(row.status ?? 'pending'),
    date: String(row.date ?? '').slice(0, 10),
    time: row.time ?? null,
    tourId: String(row.tour_id ?? ''),
    tourTitle: String(row.tour_title ?? '—'),
    className: String(row.class_name ?? '').trim(),
    firstClassLocas: locas,
    customerName: [row.customer_first_name, row.customer_last_name].filter(Boolean).join(' ').trim() || '—',
    phone: String(row.customer_phone ?? ''),
    email: String(row.customer_email ?? ''),
    counts: {
      adult: Number(row.adult_count ?? 0),
      child: Number(row.child_count ?? 0),
      infant: Number(row.infant_count ?? 0),
    },
    pax: paxCountFromRow(row),
    meals: mealCountsOfRow(row),
    money: bookingMoney(row),
    checkedInAt: row.checked_in_at ?? null,
    checkedInBy: row.checked_in_by ?? null,
    createdAt: row.created_at ?? null,
    note: (row.customer_note || row.admin_note || null) as string | null,
  }
}

/** Admin rezervasyon listesi/detayı için satıcı + tahsilat bilgisi. */
export type AdminStaffInfo = {
  channel: SaleChannel
  sellerName: string
  paidOnline: number
  paidCash: number
  paidCard: number
  paidOther: number
  collectedCash: number
  collectedCard: number
  balance: number
  checkedInAt: string | null
  checkedInBy: string | null
}

export function adminStaffInfo(row: StaffBookingRow): AdminStaffInfo {
  const m = bookingMoney(row)
  return {
    channel: m.channel,
    sellerName: m.sellerName,
    paidOnline: m.paidOnline,
    paidCash: m.paidCash,
    paidCard: m.paidCard,
    paidOther: m.paidOther,
    collectedCash: m.collectedCash,
    collectedCard: m.collectedCard,
    balance: m.balance,
    checkedInAt: row.checked_in_at ?? null,
    checkedInBy: row.checked_in_by ?? null,
  }
}
