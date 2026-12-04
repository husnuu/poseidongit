import { supabase } from '@/lib/supabase'
import {
  addMealCounts,
  sortedMeals,
  toStaffBookingView,
  type MealCount,
  type SaleChannel,
  type StaffBookingRow,
  type StaffBookingView,
} from '@/lib/staff/bookingMoney'

/** İstanbul sabit UTC+3 — gün sınırları bu saate göre. */
const TZ_OFFSET = '+03:00'

export function isDateStr(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
}

function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Raporda gösterilen rezervasyonlar: iptal/başarısız hariç. Beklemede olanlar ayrı işaretlenir. */
const EXCLUDED = ['cancelled', 'failed', 'refunded', 'overbooked']

/**
 * `basis = 'tour'`: o gün kalkan seferlerin yolcuları (check-in, gün sonu).
 * `basis = 'sale'`: o gün kesilen biletler (biletçi kasası).
 */
export async function fetchStaffBookings(
  date: string,
  basis: 'tour' | 'sale',
  filter?: { agentId?: string | null; agentEmail?: string | null }
): Promise<StaffBookingRow[]> {
  let q = supabase.from('bookings').select('*')
  if (basis === 'tour') q = q.eq('date', date)
  else q = q.gte('created_at', `${date}T00:00:00${TZ_OFFSET}`).lt('created_at', `${nextDay(date)}T00:00:00${TZ_OFFSET}`)
  if (filter?.agentId) q = q.eq('agent_id', filter.agentId)
  else if (filter?.agentEmail) q = q.eq('agent_email', filter.agentEmail)
  const { data, error } = await q.order('created_at', { ascending: true }).limit(2000)
  if (error) throw new Error(`Supabase bookings query failed: ${error.message}`)
  return ((data ?? []) as StaffBookingRow[]).filter((r) => !EXCLUDED.includes(String(r.status ?? '')))
}

export type MoneyTotals = {
  bookings: number
  pax: number
  /** Satış tutarı (ciro). */
  revenue: number
  online: number
  cash: number
  card: number
  other: number
  collectedCash: number
  collectedCard: number
  /** Toplam tahsil edilen. */
  collected: number
  /** Kapora alınan (tamamı ödenmemiş satışlarda satışta alınan). */
  deposit: number
  depositBookings: number
  /** Açık bakiye. */
  balance: number
  boardedPax: number
  meals: MealCount[]
}

type Acc = Omit<MoneyTotals, 'meals'> & { mealMap: Map<string, MealCount> }

function emptyAcc(): Acc {
  return {
    bookings: 0,
    pax: 0,
    revenue: 0,
    online: 0,
    cash: 0,
    card: 0,
    other: 0,
    collectedCash: 0,
    collectedCard: 0,
    collected: 0,
    deposit: 0,
    depositBookings: 0,
    balance: 0,
    boardedPax: 0,
    mealMap: new Map(),
  }
}

/** Ödeme beklemede (web nakit/kapıda ödeme veya yarım kalmış online ödeme) — ciroya binişte tahsil edilirse girer. */
export function isAwaitingPayment(v: StaffBookingView): boolean {
  return v.status === 'pending'
}

function addTo(acc: Acc, v: StaffBookingView) {
  const m = v.money
  const pending = isAwaitingPayment(v)
  acc.bookings += 1
  acc.pax += v.pax
  if (v.checkedInAt) acc.boardedPax += v.pax
  // Beklemedeki kayıt satış sayılmaz; binişte tahsil edildiyse o tutar ciroya girer.
  acc.revenue += pending ? m.collectedCash + m.collectedCard : m.total
  acc.online += m.paidOnline
  acc.cash += m.paidCash
  acc.card += m.paidCard
  acc.other += m.paidOther
  acc.collectedCash += m.collectedCash
  acc.collectedCard += m.collectedCard
  acc.collected += m.paidTotal
  if (m.isDeposit) {
    acc.deposit += m.paidOnline + m.paidCash + m.paidCard + m.paidOther
    acc.depositBookings += 1
  }
  if (!pending) acc.balance += m.balance
  addMealCounts(acc.mealMap, v.meals)
}

function finish(acc: Acc): MoneyTotals {
  const { mealMap, ...rest } = acc
  return { ...rest, meals: sortedMeals(mealMap) }
}

export type SellerTotals = MoneyTotals & { key: string; name: string; channel: SaleChannel }
export type TripTotals = { key: string; tourTitle: string; time: string | null; pax: number; boardedPax: number; meals: MealCount[] }

export type DailyReport = {
  date: string
  basis: 'tour' | 'sale'
  totals: MoneyTotals
  channels: Record<SaleChannel, MoneyTotals>
  sellers: SellerTotals[]
  trips: TripTotals[]
  pendingCount: number
}

export function buildDailyReport(date: string, basis: 'tour' | 'sale', views: StaffBookingView[]): DailyReport {
  const total = emptyAcc()
  const channels: Record<SaleChannel, Acc> = { web: emptyAcc(), ticketer: emptyAcc(), office: emptyAcc() }
  const sellers = new Map<string, { acc: Acc; name: string; channel: SaleChannel }>()
  const trips = new Map<string, { tourTitle: string; time: string | null; pax: number; boardedPax: number; mealMap: Map<string, MealCount> }>()
  let pendingCount = 0

  for (const v of views) {
    addTo(total, v)
    addTo(channels[v.money.channel], v)
    if (isAwaitingPayment(v)) pendingCount += 1
    const sellerKey = v.money.channel === 'ticketer' ? `t:${v.money.sellerName.toLocaleLowerCase('tr-TR')}` : v.money.channel
    let s = sellers.get(sellerKey)
    if (!s) {
      s = { acc: emptyAcc(), name: v.money.sellerName, channel: v.money.channel }
      sellers.set(sellerKey, s)
    }
    addTo(s.acc, v)
    const tripKey = `${v.tourId}|${v.time ?? ''}`
    let t = trips.get(tripKey)
    if (!t) {
      t = { tourTitle: v.tourTitle, time: v.time, pax: 0, boardedPax: 0, mealMap: new Map() }
      trips.set(tripKey, t)
    }
    t.pax += v.pax
    if (v.checkedInAt) t.boardedPax += v.pax
    addMealCounts(t.mealMap, v.meals)
  }

  const channelOrder: Record<SaleChannel, number> = { ticketer: 0, web: 1, office: 2 }
  return {
    date,
    basis,
    totals: finish(total),
    channels: { web: finish(channels.web), ticketer: finish(channels.ticketer), office: finish(channels.office) },
    sellers: [...sellers.entries()]
      .map(([key, s]) => ({ key, name: s.name, channel: s.channel, ...finish(s.acc) }))
      .sort((a, b) => channelOrder[a.channel] - channelOrder[b.channel] || b.revenue - a.revenue),
    trips: [...trips.entries()]
      .map(([key, t]) => ({ key, tourTitle: t.tourTitle, time: t.time, pax: t.pax, boardedPax: t.boardedPax, meals: sortedMeals(t.mealMap) }))
      .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.tourTitle.localeCompare(b.tourTitle, 'tr')),
    pendingCount,
  }
}

export async function getDailyReport(date: string, basis: 'tour' | 'sale') {
  const rows = await fetchStaffBookings(date, basis)
  const views = rows.map(toStaffBookingView)
  return { report: buildDailyReport(date, basis, views), bookings: views }
}
