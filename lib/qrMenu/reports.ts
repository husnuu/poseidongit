import { buildXlsx, type XlsxSheet } from '@/lib/xlsx'
import {
  QR_LOCATION_KIND_LABELS,
  QR_ORDER_STATUS_LABELS,
  QR_REFUND_STATUS_LABELS,
  categoryLabel,
  isQrLocationKind,
} from './config'
import { listPaidOrdersForReport } from './db'
import type { QrOrder } from './types'

/**
 * QR menü satış raporu. Yalnızca QR menü siparişleri (qr_orders) — tur bileti satışları ayrı
 * tablolarda ve ayrı raporlarda (Gün sonu) kalır, burada karışmaz.
 *
 * Tanımlar:
 *  - Ciro: ödemesi alınmış ve iptal edilmemiş siparişlerin toplamı.
 *  - İptal: ödendikten sonra iptal edilen siparişler (tutar ciroya girmez).
 *  - İade: iptal edilen siparişlerden iadesi tamamlananlar; "iade bekleyen" henüz iade edilmemiş.
 *  - Tarih ve saatler İstanbul saatine göre, ödeme anına göredir.
 */

export type ReportGroup = 'day' | 'week' | 'month'

type Agg = { key: string; label: string; orders: number; revenue: number }
type ItemAgg = { key: string; label: string; category: string; qty: number; revenue: number }

export type QrReport = {
  from: string
  to: string
  group: ReportGroup
  summary: {
    orders: number
    revenue: number
    avgBasket: number
    itemsSold: number
    cancelledOrders: number
    cancelledAmount: number
    refundedAmount: number
    pendingRefundAmount: number
    grossCollected: number
  }
  timing: {
    prepAvgMin: number | null
    prepCount: number
    deliveryAvgMin: number | null
    deliveryCount: number
    totalAvgMin: number | null
  }
  periods: (Agg & { avgBasket: number; cancelledAmount: number })[]
  products: ItemAgg[]
  categories: (Agg & { qty: number })[]
  sections: (Agg & { avgBasket: number })[]
  decks: (Agg & { avgBasket: number })[]
  kinds: (Agg & { avgBasket: number })[]
  locations: (Agg & { avgBasket: number; section: string })[]
  hours: { hour: number; orders: number; revenue: number }[]
}

const TR_OFFSET_MS = 3 * 60 * 60 * 1000 // Türkiye 2016'dan beri sabit UTC+3

export function istanbulDateOf(iso: string): string {
  return new Date(Date.parse(iso) + TR_OFFSET_MS).toISOString().slice(0, 10)
}
function istanbulHourOf(iso: string): number {
  return new Date(Date.parse(iso) + TR_OFFSET_MS).getUTCHours()
}

export function isDateStr(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`))
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number)
  return `${d} ${MONTHS[m - 1].slice(0, 3)}`
}

function periodOf(date: string, group: ReportGroup): { key: string; label: string } {
  if (group === 'day') {
    const [y, m, d] = date.split('-').map(Number)
    return { key: date, label: `${d} ${MONTHS[m - 1]} ${y}` }
  }
  if (group === 'month') {
    const [y, m] = date.split('-').map(Number)
    return { key: date.slice(0, 7), label: `${MONTHS[m - 1]} ${y}` }
  }
  // Hafta: pazartesi başlar.
  const d = new Date(`${date}T12:00:00Z`)
  const monday = addDays(date, -((d.getUTCDay() + 6) % 7))
  return { key: monday, label: `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}` }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function minutesBetween(a: string | null, b: string | null): number | null {
  if (!a || !b) return null
  const d = (Date.parse(b) - Date.parse(a)) / 60_000
  return Number.isFinite(d) && d >= 0 && d < 24 * 60 ? d : null
}

function avg(list: number[]): number | null {
  return list.length ? Math.round((list.reduce((s, x) => s + x, 0) / list.length) * 10) / 10 : null
}

function bump(map: Map<string, Agg>, key: string, label: string, revenue: number) {
  const a = map.get(key) ?? { key, label, orders: 0, revenue: 0 }
  a.orders += 1
  a.revenue += revenue
  map.set(key, a)
}

const withAvg = <T extends Agg>(a: T) => ({ ...a, revenue: round2(a.revenue), avgBasket: a.orders ? round2(a.revenue / a.orders) : 0 })
const byRevenue = (a: Agg, b: Agg) => b.revenue - a.revenue || b.orders - a.orders

export function kindLabel(kind: string | null): string {
  return kind && isQrLocationKind(kind) ? QR_LOCATION_KIND_LABELS[kind] : 'Belirtilmemiş'
}

export function computeReport(orders: QrOrder[], from: string, to: string, group: ReportGroup): QrReport {
  const live = orders.filter((o) => o.status !== 'cancelled' && o.paidAt)
  const cancelled = orders.filter((o) => o.status === 'cancelled')

  const periods = new Map<string, Agg & { cancelledAmount: number }>()
  const sections = new Map<string, Agg>()
  const decks = new Map<string, Agg>()
  const kinds = new Map<string, Agg>()
  const locations = new Map<string, Agg & { section: string }>()
  const products = new Map<string, ItemAgg>()
  const categories = new Map<string, Agg & { qty: number }>()
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, revenue: 0 }))
  const prep: number[] = []
  const delivery: number[] = []
  const total: number[] = []
  let itemsSold = 0

  for (const o of live) {
    const date = istanbulDateOf(o.paidAt!)
    const p = periodOf(date, group)
    const per = periods.get(p.key) ?? { ...p, orders: 0, revenue: 0, cancelledAmount: 0 }
    per.orders += 1
    per.revenue += o.total
    periods.set(p.key, per)

    bump(sections, o.location.section || '—', o.location.section || 'Belirtilmemiş', o.total)
    bump(decks, o.location.deck || '—', o.location.deck || 'Belirtilmemiş', o.total)
    bump(kinds, o.location.kind || '—', kindLabel(o.location.kind), o.total)
    const locKey = o.locationId ?? o.location.name
    const loc = locations.get(locKey) ?? { key: locKey, label: o.location.name, section: o.location.section, orders: 0, revenue: 0 }
    loc.orders += 1
    loc.revenue += o.total
    locations.set(locKey, loc)

    const h = hours[istanbulHourOf(o.paidAt!)]
    h.orders += 1
    h.revenue += o.total

    for (const it of o.items) {
      itemsSold += it.qty
      const pr = products.get(it.itemId) ?? { key: it.itemId, label: it.title, category: it.category, qty: 0, revenue: 0 }
      pr.qty += it.qty
      pr.revenue += it.lineTotal
      products.set(it.itemId, pr)
      const c = categories.get(it.category) ?? { key: it.category, label: categoryLabel(it.category), orders: 0, revenue: 0, qty: 0 }
      c.qty += it.qty
      c.revenue += it.lineTotal
      categories.set(it.category, c)
    }
    // Kategori "sipariş sayısı": kategoriyi içeren sipariş adedi.
    for (const cat of new Set(o.items.map((i) => i.category))) categories.get(cat)!.orders += 1

    const pm = minutesBetween(o.paidAt, o.readyAt)
    const dm = minutesBetween(o.readyAt, o.deliveredAt)
    const tm = minutesBetween(o.paidAt, o.deliveredAt)
    if (pm != null) prep.push(pm)
    if (dm != null && o.status === 'delivered') delivery.push(dm)
    if (tm != null && o.status === 'delivered') total.push(tm)
  }

  for (const o of cancelled) {
    if (!o.paidAt) continue
    const p = periodOf(istanbulDateOf(o.paidAt), group)
    const per = periods.get(p.key) ?? { ...p, orders: 0, revenue: 0, cancelledAmount: 0 }
    per.cancelledAmount += o.total
    periods.set(p.key, per)
  }

  const revenue = live.reduce((s, o) => s + o.total, 0)
  const refundedAmount = cancelled.filter((o) => o.refundStatus === 'refunded').reduce((s, o) => s + (o.refund.amount ?? o.total), 0)
  const pendingRefundAmount = cancelled.filter((o) => o.refundStatus === 'pending' || o.refundStatus === 'failed').reduce((s, o) => s + o.total, 0)

  return {
    from,
    to,
    group,
    summary: {
      orders: live.length,
      revenue: round2(revenue),
      avgBasket: live.length ? round2(revenue / live.length) : 0,
      itemsSold,
      cancelledOrders: cancelled.length,
      cancelledAmount: round2(cancelled.reduce((s, o) => s + o.total, 0)),
      refundedAmount: round2(refundedAmount),
      pendingRefundAmount: round2(pendingRefundAmount),
      grossCollected: round2(orders.reduce((s, o) => s + o.total, 0) - refundedAmount),
    },
    timing: {
      prepAvgMin: avg(prep),
      prepCount: prep.length,
      deliveryAvgMin: avg(delivery),
      deliveryCount: delivery.length,
      totalAvgMin: avg(total),
    },
    periods: Array.from(periods.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((p) => ({ ...withAvg(p), cancelledAmount: round2(p.cancelledAmount) })),
    products: Array.from(products.values())
      .map((p) => ({ ...p, revenue: round2(p.revenue) }))
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue),
    categories: Array.from(categories.values())
      .map((c) => ({ ...c, revenue: round2(c.revenue) }))
      .sort(byRevenue),
    sections: Array.from(sections.values()).sort(byRevenue).map(withAvg),
    decks: Array.from(decks.values()).sort(byRevenue).map(withAvg),
    kinds: Array.from(kinds.values()).sort(byRevenue).map(withAvg),
    locations: Array.from(locations.values()).sort(byRevenue).map((l) => ({ ...withAvg(l), section: l.section })),
    hours: hours.map((h) => ({ ...h, revenue: round2(h.revenue) })),
  }
}

export async function buildReport(from: string, to: string, group: ReportGroup): Promise<{ report: QrReport; orders: QrOrder[] }> {
  const orders = await listPaidOrdersForReport(`${from}T00:00:00+03:00`, `${addDays(to, 1)}T00:00:00+03:00`)
  return { report: computeReport(orders, from, to, group), orders }
}

// ─── Excel ─────────────────────────────────────────────────────────────────────

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0)

export function reportToXlsx(report: QrReport, orders: QrOrder[]): Buffer {
  const s = report.summary
  const tm = report.timing
  const groupLabel = report.group === 'day' ? 'Gün' : report.group === 'week' ? 'Hafta' : 'Ay'
  const sheets: XlsxSheet[] = [
    {
      name: 'Özet',
      widths: [34, 18],
      moneyCols: [1],
      rows: [
        ['QR menü satış raporu', ''],
        ['Tarih aralığı', `${report.from} – ${report.to}`],
        ['Ciro (iptaller hariç, TL)', s.revenue],
        ['Sipariş sayısı', s.orders],
        ['Ortalama sepet (TL)', s.avgBasket],
        ['Satılan ürün adedi', s.itemsSold],
        ['İptal edilen sipariş', s.cancelledOrders],
        ['İptal tutarı (TL)', s.cancelledAmount],
        ['İade edilen (TL)', s.refundedAmount],
        ['İade bekleyen (TL)', s.pendingRefundAmount],
        ['Tahsil edilen − iade (TL)', s.grossCollected],
        ['Ortalama hazırlama süresi (dk)', tm.prepAvgMin ?? ''],
        ['Ortalama teslimat süresi (dk)', tm.deliveryAvgMin ?? ''],
        ['Ödemeden teslime ortalama (dk)', tm.totalAvgMin ?? ''],
        ['Not', 'Yalnızca QR menü siparişleri; tur bileti satışları dahil değildir. Saatler İstanbul saatidir.'],
      ],
    },
    {
      name: 'Dönemler',
      widths: [26, 12, 16, 16, 16],
      moneyCols: [2, 3, 4],
      rows: [[groupLabel, 'Sipariş', 'Ciro (TL)', 'Ort. sepet (TL)', 'İptal (TL)'], ...report.periods.map((p) => [p.label, p.orders, p.revenue, p.avgBasket, p.cancelledAmount])],
    },
    {
      name: 'Ürünler',
      widths: [34, 20, 10, 16, 10],
      moneyCols: [3],
      rows: [['Ürün', 'Kategori', 'Adet', 'Ciro (TL)', 'Pay (%)'], ...report.products.map((p) => [p.label, categoryLabel(p.category), p.qty, p.revenue, pct(p.revenue, s.revenue)])],
    },
    {
      name: 'Kategoriler',
      widths: [24, 10, 12, 16, 10],
      moneyCols: [3],
      rows: [['Kategori', 'Adet', 'Sipariş', 'Ciro (TL)', 'Pay (%)'], ...report.categories.map((c) => [c.label, c.qty, c.orders, c.revenue, pct(c.revenue, s.revenue)])],
    },
    ...(
      [
        ['Bölümler (sınıf)', 'Bölüm', report.sections],
        ['Katlar', 'Kat', report.decks],
        ['Konum türleri', 'Tür', report.kinds],
      ] as const
    ).map(([name, head, list]) => ({
      name,
      widths: [26, 10, 16, 16, 10],
      moneyCols: [2, 3],
      rows: [[head, 'Sipariş', 'Ciro (TL)', 'Ort. sepet (TL)', 'Pay (%)'], ...list.map((a) => [a.label, a.orders, a.revenue, a.avgBasket, pct(a.revenue, s.revenue)])],
    })),
    {
      name: 'Konumlar',
      widths: [32, 18, 10, 16, 16],
      moneyCols: [3, 4],
      rows: [['Konum', 'Bölüm', 'Sipariş', 'Ciro (TL)', 'Ort. sepet (TL)'], ...report.locations.map((l) => [l.label, l.section, l.orders, l.revenue, l.avgBasket])],
    },
    {
      name: 'Saatlik',
      widths: [14, 10, 16],
      moneyCols: [2],
      rows: [['Saat', 'Sipariş', 'Ciro (TL)'], ...report.hours.map((h) => [`${String(h.hour).padStart(2, '0')}:00–${String(h.hour).padStart(2, '0')}:59`, h.orders, h.revenue])],
    },
    {
      name: 'Siparişler',
      widths: [10, 12, 8, 30, 16, 10, 14, 60, 8, 14, 16, 16, 14, 12, 12, 30],
      moneyCols: [9, 12],
      rows: [
        ['No', 'Tarih', 'Saat', 'Konum', 'Bölüm', 'Kat', 'Tür', 'Ürünler', 'Adet', 'Tutar (TL)', 'Durum', 'İade', 'İade tutarı', 'Hazırlama (dk)', 'Teslimat (dk)', 'İptal nedeni'],
        ...orders.map((o) => {
          const prepMin = minutesBetween(o.paidAt, o.readyAt)
          const delMin = minutesBetween(o.readyAt, o.deliveredAt)
          return [
            o.orderNo ?? '',
            o.paidAt ? istanbulDateOf(o.paidAt) : '',
            o.paidAt ? new Date(Date.parse(o.paidAt) + TR_OFFSET_MS).toISOString().slice(11, 16) : '',
            o.location.name,
            o.location.section,
            o.location.deck ?? '',
            kindLabel(o.location.kind),
            o.items.map((i) => `${i.qty} × ${i.title}${i.note ? ` (${i.note})` : ''}`).join(', '),
            o.itemCount,
            o.total,
            QR_ORDER_STATUS_LABELS[o.status],
            QR_REFUND_STATUS_LABELS[o.refundStatus],
            o.refund.amount ?? '',
            prepMin != null ? Math.round(prepMin) : '',
            delMin != null ? Math.round(delMin) : '',
            o.cancelReason ?? '',
          ]
        }),
      ],
    },
  ]
  return buildXlsx(sheets)
}
