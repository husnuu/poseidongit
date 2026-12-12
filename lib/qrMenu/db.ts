import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { supabase } from '@/lib/supabase'
import {
  QR_PAYMENT_OID_PREFIX,
  isQrLocationKind,
  locationDisplayName,
  type QrOrderStatus,
  type QrPaymentStatus,
  type QrRefundStatus,
  type QrStation,
} from './config'
import type {
  QrActor,
  QrCustomerOrder,
  QrLocation,
  QrMenuSettings,
  QrOrder,
  QrOrderEvent,
  QrOrderItem,
  QrStationState,
} from './types'

/**
 * QR menü — Supabase erişimi. Tablolar docs/supabase-qr-menu.sql ile oluşturulur;
 * yalnızca sunucu (service role) kullanır.
 */

export class QrSetupError extends Error {
  constructor() {
    super('QR menü tabloları bulunamadı. docs/supabase-qr-menu.sql dosyasını Supabase SQL Editor’de çalıştırın.')
  }
}

function isMissingTable(message: string | undefined): boolean {
  const m = (message ?? '').toLowerCase()
  return m.includes('qr_') && (m.includes('does not exist') || m.includes('could not find'))
}

function fail(context: string, error: { message?: string } | null): never {
  if (isMissingTable(error?.message)) throw new QrSetupError()
  throw new Error(`[qrMenu] ${context}: ${error?.message ?? 'bilinmeyen hata'}`)
}

type Row = Record<string, unknown>
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const num = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const numOrNull = (v: unknown): number | null => (v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null)

// ─── Konumlar ──────────────────────────────────────────────────────────────────

const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

/** 9 karakter, karışabilecek harfler (0/o, 1/l/i) yok: ~44 bit, tahmin edilemez. */
export function generateLocationCode(): string {
  let out = ''
  for (let i = 0; i < 9; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return out
}

export function isValidLocationCode(code: unknown): code is string {
  return typeof code === 'string' && /^[a-z0-9]{6,16}$/.test(code)
}

function toLocation(r: Row): QrLocation {
  return {
    id: str(r.id),
    code: str(r.code),
    section: str(r.section),
    deck: strOrNull(r.deck),
    kind: isQrLocationKind(r.kind) ? r.kind : 'diger',
    label: str(r.label),
    isActive: r.is_active !== false,
    orderingEnabled: r.ordering_enabled !== false,
    sortOrder: num(r.sort_order),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at ?? r.created_at),
  }
}

export async function listLocations(): Promise<QrLocation[]> {
  const { data, error } = await supabase
    .from('qr_locations')
    .select('*')
    .order('section', { ascending: true })
    .order('sort_order', { ascending: true })
    .order('label', { ascending: true })
  if (error) fail('konumlar okunamadı', error)
  return (data ?? []).map((r) => toLocation(r as Row))
}

export async function getLocationById(id: string): Promise<QrLocation | null> {
  const { data, error } = await supabase.from('qr_locations').select('*').eq('id', id).maybeSingle()
  if (error) fail('konum okunamadı', error)
  return data ? toLocation(data as Row) : null
}

export async function getLocationByCode(code: string): Promise<QrLocation | null> {
  if (!isValidLocationCode(code)) return null
  const { data, error } = await supabase.from('qr_locations').select('*').eq('code', code).maybeSingle()
  if (error) fail('konum okunamadı', error)
  return data ? toLocation(data as Row) : null
}

export type LocationInput = {
  section: string
  deck: string | null
  kind: QrLocation['kind']
  label: string
  sortOrder: number
  isActive?: boolean
  orderingEnabled?: boolean
}

export async function createLocations(inputs: LocationInput[]): Promise<QrLocation[]> {
  if (inputs.length === 0) return []
  // Kod çakışması (çok düşük olasılık) olursa yeni kodlarla bir kez daha dene.
  for (let attempt = 0; attempt < 3; attempt++) {
    const rows = inputs.map((i) => ({
      code: generateLocationCode(),
      section: i.section,
      deck: i.deck,
      kind: i.kind,
      label: i.label,
      sort_order: i.sortOrder,
      is_active: i.isActive ?? true,
      ordering_enabled: i.orderingEnabled ?? true,
    }))
    const { data, error } = await supabase.from('qr_locations').insert(rows).select('*')
    if (!error) return (data ?? []).map((r) => toLocation(r as Row))
    if (!/duplicate|unique/i.test(error.message)) fail('konum eklenemedi', error)
  }
  throw new Error('[qrMenu] konum kodu üretilemedi')
}

export async function updateLocation(
  id: string,
  patch: Partial<Pick<LocationInput, 'section' | 'deck' | 'kind' | 'label' | 'sortOrder' | 'isActive' | 'orderingEnabled'>>,
): Promise<QrLocation | null> {
  const update: Row = {}
  if (patch.section !== undefined) update.section = patch.section
  if (patch.deck !== undefined) update.deck = patch.deck
  if (patch.kind !== undefined) update.kind = patch.kind
  if (patch.label !== undefined) update.label = patch.label
  if (patch.sortOrder !== undefined) update.sort_order = patch.sortOrder
  if (patch.isActive !== undefined) update.is_active = patch.isActive
  if (patch.orderingEnabled !== undefined) update.ordering_enabled = patch.orderingEnabled
  if (Object.keys(update).length === 0) return getLocationById(id)
  update.updated_at = new Date().toISOString()
  const { data, error } = await supabase.from('qr_locations').update(update).eq('id', id).select('*').maybeSingle()
  if (error) fail('konum güncellenemedi', error)
  return data ? toLocation(data as Row) : null
}

// ─── Ayarlar ───────────────────────────────────────────────────────────────────

function toStationMap(v: unknown): Record<string, QrStation> {
  const out: Record<string, QrStation> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, s] of Object.entries(v as Row)) {
      if (s === 'bar' || s === 'kitchen') out[k] = s
    }
  }
  return out
}

export async function getSettings(): Promise<QrMenuSettings> {
  const { data, error } = await supabase.from('qr_menu_settings').select('*').eq('id', 1).maybeSingle()
  if (error) fail('ayarlar okunamadı', error)
  const r = (data ?? {}) as Row
  return {
    orderingEnabled: data ? r.ordering_enabled !== false : true,
    closedMessage: strOrNull(r.closed_message),
    stationMap: toStationMap(r.station_map),
    updatedAt: strOrNull(r.updated_at),
    updatedBy: strOrNull(r.updated_by),
  }
}

export async function updateSettings(
  patch: Partial<Pick<QrMenuSettings, 'orderingEnabled' | 'closedMessage' | 'stationMap'>>,
  by: string,
): Promise<QrMenuSettings> {
  const row: Row = { id: 1, updated_at: new Date().toISOString(), updated_by: by }
  if (patch.orderingEnabled !== undefined) row.ordering_enabled = patch.orderingEnabled
  if (patch.closedMessage !== undefined) row.closed_message = patch.closedMessage
  if (patch.stationMap !== undefined) row.station_map = patch.stationMap
  const { error } = await supabase.from('qr_menu_settings').upsert(row, { onConflict: 'id' })
  if (error) fail('ayarlar kaydedilemedi', error)
  return getSettings()
}

// ─── Stok (anlık satışa kapatma) ───────────────────────────────────────────────

export async function getSoldOutIds(): Promise<Set<string>> {
  const { data, error } = await supabase.from('qr_menu_stock').select('item_id, sold_out').eq('sold_out', true)
  if (error) fail('stok okunamadı', error)
  return new Set((data ?? []).map((r) => str((r as Row).item_id)))
}

export async function setSoldOut(itemId: string, soldOut: boolean, by: string): Promise<void> {
  if (soldOut) {
    const { error } = await supabase
      .from('qr_menu_stock')
      .upsert({ item_id: itemId, sold_out: true, updated_at: new Date().toISOString(), updated_by: by }, { onConflict: 'item_id' })
    if (error) fail('stok güncellenemedi', error)
  } else {
    const { error } = await supabase.from('qr_menu_stock').delete().eq('item_id', itemId)
    if (error) fail('stok güncellenemedi', error)
  }
}

// ─── Siparişler ────────────────────────────────────────────────────────────────

const ORDER_STATUSES = new Set(['awaiting_payment', 'new', 'preparing', 'ready', 'delivered', 'cancelled'])
const PAYMENT_STATUSES = new Set(['pending', 'paid', 'failed', 'unverified'])
const REFUND_STATUSES = new Set(['none', 'pending', 'refunded', 'failed'])

function toItem(r: Row): QrOrderItem {
  return {
    id: str(r.id),
    itemId: str(r.item_id),
    title: str(r.title),
    titleDisplay: strOrNull(r.title_display),
    category: str(r.category),
    station: r.station === 'kitchen' ? 'kitchen' : 'bar',
    unitPrice: num(r.unit_price),
    qty: num(r.qty),
    lineTotal: num(r.line_total),
    note: strOrNull(r.note),
    readyAt: strOrNull(r.ready_at),
    readyBy: strOrNull(r.ready_by),
  }
}

export function stationStates(items: QrOrderItem[], started: Record<QrStation, string | null>): Partial<Record<QrStation, QrStationState>> {
  const out: Partial<Record<QrStation, QrStationState>> = {}
  for (const station of ['bar', 'kitchen'] as const) {
    const own = items.filter((i) => i.station === station)
    if (own.length === 0) continue
    if (own.every((i) => i.readyAt)) out[station] = 'ready'
    else if (started[station] || own.some((i) => i.readyAt)) out[station] = 'preparing'
    else out[station] = 'new'
  }
  return out
}

function toOrder(r: Row, items: QrOrderItem[]): QrOrder {
  const location = {
    section: str(r.location_section),
    deck: strOrNull(r.location_deck),
    kind: strOrNull(r.location_kind),
    label: str(r.location_label),
  }
  const stationStarted = { bar: strOrNull(r.bar_started_at), kitchen: strOrNull(r.kitchen_started_at) }
  return {
    id: str(r.id),
    orderNo: numOrNull(r.order_no),
    locationId: strOrNull(r.location_id),
    locationCode: str(r.location_code),
    location: { ...location, name: locationDisplayName(location) },
    locale: str(r.locale) || 'tr',
    note: strOrNull(r.note),
    itemCount: num(r.item_count),
    total: num(r.total_amount),
    status: (ORDER_STATUSES.has(str(r.status)) ? str(r.status) : 'awaiting_payment') as QrOrderStatus,
    paymentStatus: (PAYMENT_STATUSES.has(str(r.payment_status)) ? str(r.payment_status) : 'pending') as QrPaymentStatus,
    refundStatus: (REFUND_STATUSES.has(str(r.refund_status)) ? str(r.refund_status) : 'none') as QrRefundStatus,
    paidAt: strOrNull(r.paid_at),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at ?? r.created_at),
    preparingAt: strOrNull(r.preparing_at),
    readyAt: strOrNull(r.ready_at),
    deliveredAt: strOrNull(r.delivered_at),
    cancelledAt: strOrNull(r.cancelled_at),
    cancelReason: strOrNull(r.cancel_reason),
    refund: {
      amount: numOrNull(r.refund_amount),
      method: strOrNull(r.refund_method),
      note: strOrNull(r.refund_note),
      error: strOrNull(r.refund_error),
      at: strOrNull(r.refunded_at),
      by: strOrNull(r.refunded_by),
    },
    payment: { oid: strOrNull(r.payment_oid), authCode: strOrNull(r.auth_code), error: strOrNull(r.payment_error) },
    stationStarted,
    stations: stationStates(items, stationStarted),
    items,
  }
}

export function toCustomerOrder(order: QrOrder): QrCustomerOrder {
  return {
    id: order.id,
    orderNo: order.orderNo,
    locationCode: order.locationCode,
    locationName: order.location.name,
    status: order.status,
    paymentStatus: order.paymentStatus,
    refundStatus: order.refundStatus,
    total: order.total,
    note: order.note,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    preparingAt: order.preparingAt,
    readyAt: order.readyAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    items: order.items.map((i) => ({
      itemId: i.itemId,
      title: i.titleDisplay || i.title,
      qty: i.qty,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      note: i.note,
    })),
  }
}

async function itemsForOrders(orderIds: string[]): Promise<Map<string, QrOrderItem[]>> {
  const map = new Map<string, QrOrderItem[]>()
  if (orderIds.length === 0) return map
  // URL uzunluğu sınırı: 150'lik parçalar.
  for (let i = 0; i < orderIds.length; i += 150) {
    const chunk = orderIds.slice(i, i + 150)
    const { data, error } = await supabase
      .from('qr_order_items')
      .select('*')
      .in('order_id', chunk)
      .order('created_at', { ascending: true })
    if (error) fail('sipariş ürünleri okunamadı', error)
    for (const r of data ?? []) {
      const row = r as Row
      const key = str(row.order_id)
      const list = map.get(key) ?? []
      list.push(toItem(row))
      map.set(key, list)
    }
  }
  return map
}

async function withItems(rows: Row[]): Promise<QrOrder[]> {
  const items = await itemsForOrders(rows.map((r) => str(r.id)))
  return rows.map((r) => toOrder(r, items.get(str(r.id)) ?? []))
}

export type OrderRowSecret = { id: string; accessToken: string; locationCode: string; status: string; paymentStatus: string; createdAt: string; total: number; locale: string }

/** Erişim anahtarı dahil ham satır — yalnızca doğrulama akışları kullanır. */
export async function getOrderSecret(id: string): Promise<OrderRowSecret | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase
    .from('qr_orders')
    .select('id, access_token, location_code, status, payment_status, created_at, total_amount, locale')
    .eq('id', id)
    .maybeSingle()
  if (error) fail('sipariş okunamadı', error)
  if (!data) return null
  const r = data as Row
  return {
    id: str(r.id),
    accessToken: str(r.access_token),
    locationCode: str(r.location_code),
    status: str(r.status),
    paymentStatus: str(r.payment_status),
    createdAt: str(r.created_at),
    total: num(r.total_amount),
    locale: str(r.locale) || 'tr',
  }
}

export async function getOrder(id: string): Promise<QrOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await supabase.from('qr_orders').select('*').eq('id', id).maybeSingle()
  if (error) fail('sipariş okunamadı', error)
  if (!data) return null
  return (await withItems([data as Row]))[0] ?? null
}

export async function findOrderIdByClientKey(clientKey: string): Promise<string | null> {
  const { data, error } = await supabase.from('qr_orders').select('id').eq('client_key', clientKey).maybeSingle()
  if (error) fail('sipariş okunamadı', error)
  return data ? str((data as Row).id) : null
}

export type ListOrdersFilter = {
  statuses?: QrOrderStatus[]
  paymentStatuses?: QrPaymentStatus[]
  refundStatuses?: QrRefundStatus[]
  /** paid_at aralığı (ISO). */
  paidFrom?: string
  paidTo?: string
  /** created_at alt sınırı (ISO). */
  createdFrom?: string
  limit?: number
  order?: 'paid_asc' | 'paid_desc' | 'created_desc' | 'updated_desc'
}

export async function listOrders(filter: ListOrdersFilter): Promise<QrOrder[]> {
  let q = supabase.from('qr_orders').select('*')
  if (filter.statuses?.length) q = q.in('status', filter.statuses)
  if (filter.paymentStatuses?.length) q = q.in('payment_status', filter.paymentStatuses)
  if (filter.refundStatuses?.length) q = q.in('refund_status', filter.refundStatuses)
  if (filter.paidFrom) q = q.gte('paid_at', filter.paidFrom)
  if (filter.paidTo) q = q.lt('paid_at', filter.paidTo)
  if (filter.createdFrom) q = q.gte('created_at', filter.createdFrom)
  const order = filter.order ?? 'paid_asc'
  if (order === 'paid_asc') q = q.order('paid_at', { ascending: true })
  else if (order === 'paid_desc') q = q.order('paid_at', { ascending: false })
  else if (order === 'updated_desc') q = q.order('updated_at', { ascending: false })
  else q = q.order('created_at', { ascending: false })
  q = q.limit(filter.limit ?? 300)
  const { data, error } = await q
  if (error) fail('siparişler okunamadı', error)
  return withItems((data ?? []) as Row[])
}

/** Raporlar için: ödenmiş tüm siparişler (sayfa sayfa), ürünlerle birlikte. */
export async function listPaidOrdersForReport(paidFrom: string, paidTo: string): Promise<QrOrder[]> {
  const rows: Row[] = []
  const PAGE = 1000
  for (let offset = 0; offset < 200_000; offset += PAGE) {
    const { data, error } = await supabase
      .from('qr_orders')
      .select('*')
      .eq('payment_status', 'paid')
      .gte('paid_at', paidFrom)
      .lt('paid_at', paidTo)
      .order('paid_at', { ascending: true })
      .range(offset, offset + PAGE - 1)
    if (error) fail('rapor verisi okunamadı', error)
    const page = (data ?? []) as Row[]
    rows.push(...page)
    if (page.length < PAGE) break
  }
  return withItems(rows)
}

export type NewOrderLine = {
  itemId: string
  title: string
  titleDisplay: string
  category: string
  station: QrStation
  unitPrice: number
  qty: number
  note: string | null
}

export async function insertPendingOrder(input: {
  location: QrLocation
  clientKey: string
  locale: string
  note: string | null
  lines: NewOrderLine[]
}): Promise<{ id: string; accessToken: string }> {
  const accessToken = randomBytes(24).toString('base64url')
  const total = input.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0)
  const { data, error } = await supabase
    .from('qr_orders')
    .insert({
      client_key: input.clientKey,
      access_token: accessToken,
      location_id: input.location.id,
      location_code: input.location.code,
      location_section: input.location.section,
      location_deck: input.location.deck,
      location_kind: input.location.kind,
      location_label: input.location.label,
      locale: input.locale,
      note: input.note,
      item_count: input.lines.reduce((s, l) => s + l.qty, 0),
      total_amount: Math.round(total * 100) / 100,
      currency: 'TRY',
      status: 'awaiting_payment',
      payment_status: 'pending',
      refund_status: 'none',
    })
    .select('id')
    .single()
  if (error) {
    if (/duplicate|unique/i.test(error.message) && /client_key/i.test(error.message)) {
      const existing = await findOrderIdByClientKey(input.clientKey)
      if (existing) {
        const secret = await getOrderSecret(existing)
        if (secret) return { id: secret.id, accessToken: secret.accessToken }
      }
    }
    fail('sipariş oluşturulamadı', error)
  }
  const id = str((data as Row).id)
  const { error: itemsError } = await supabase.from('qr_order_items').insert(
    input.lines.map((l) => ({
      order_id: id,
      item_id: l.itemId,
      title: l.title,
      title_display: l.titleDisplay,
      category: l.category,
      station: l.station,
      unit_price: l.unitPrice,
      qty: l.qty,
      line_total: Math.round(l.unitPrice * l.qty * 100) / 100,
      note: l.note,
    })),
  )
  if (itemsError) {
    await supabase.from('qr_orders').delete().eq('id', id)
    fail('sipariş ürünleri kaydedilemedi', itemsError)
  }
  return { id, accessToken }
}

/**
 * Koşullu güncelleme: yalnızca `where` eşleşirse yazar ve güncel satırı döner;
 * eşleşmezse null (başka bir istek durumu çoktan değiştirmiş demektir).
 */
export async function updateOrderIf(
  id: string,
  where: { status?: QrOrderStatus[]; paymentStatus?: QrPaymentStatus[]; refundStatus?: QrRefundStatus[] },
  patch: Row,
): Promise<QrOrder | null> {
  let q = supabase.from('qr_orders').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  if (where.status?.length) q = q.in('status', where.status)
  if (where.paymentStatus?.length) q = q.in('payment_status', where.paymentStatus)
  if (where.refundStatus?.length) q = q.in('refund_status', where.refundStatus)
  const { data, error } = await q.select('*')
  if (error) fail('sipariş güncellenemedi', error)
  const row = (data ?? [])[0] as Row | undefined
  if (!row) return null
  return (await withItems([row]))[0] ?? null
}

export async function setItemsReady(orderId: string, itemIds: string[] | 'all', station: QrStation | null, ready: boolean, by: string): Promise<void> {
  let q = supabase
    .from('qr_order_items')
    .update(ready ? { ready_at: new Date().toISOString(), ready_by: by } : { ready_at: null, ready_by: null })
    .eq('order_id', orderId)
  if (itemIds !== 'all') q = q.in('id', itemIds)
  if (station) q = q.eq('station', station)
  // Yalnızca durumu gerçekten değişenler: hazır olanın saati ezilmesin.
  q = ready ? q.is('ready_at', null) : q.not('ready_at', 'is', null)
  const { error } = await q
  if (error) fail('ürün durumu güncellenemedi', error)
}

// ─── Olay kaydı ───────────────────────────────────────────────────────────────

export async function logOrderEvent(
  orderId: string,
  action: string,
  actor: QrActor,
  extra: { from?: string | null; to?: string | null; detail?: string | null } = {},
): Promise<void> {
  const { error } = await supabase.from('qr_order_events').insert({
    order_id: orderId,
    action,
    from_status: extra.from ?? null,
    to_status: extra.to ?? null,
    detail: extra.detail ? extra.detail.slice(0, 500) : null,
    actor_type: actor.type,
    actor_id: actor.id ?? null,
    actor_name: actor.name ?? null,
    actor_role: actor.role ?? null,
  })
  // Kayıt yazılamazsa işlem geri alınmaz; sunucu günlüğüne düşer.
  if (error) console.error('[qrMenu] olay kaydı yazılamadı', { orderId, action, error: error.message })
}

export async function listOrderEvents(orderId: string): Promise<QrOrderEvent[]> {
  const { data, error } = await supabase
    .from('qr_order_events')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: true })
  if (error) fail('sipariş geçmişi okunamadı', error)
  return (data ?? []).map((x) => {
    const r = x as Row
    return {
      id: num(r.id),
      orderId: str(r.order_id),
      at: str(r.created_at),
      action: str(r.action),
      fromStatus: strOrNull(r.from_status),
      toStatus: strOrNull(r.to_status),
      detail: strOrNull(r.detail),
      actorType: str(r.actor_type),
      actorName: strOrNull(r.actor_name),
      actorRole: strOrNull(r.actor_role),
    }
  })
}

// ─── Ödeme denemeleri ─────────────────────────────────────────────────────────

export type QrPaymentAttempt = {
  oid: string
  orderId: string
  amount: number
  status: 'started' | 'approved' | 'failed' | 'unverified' | 'duplicate' | 'refunded'
  error: string | null
  authCode: string | null
  createdAt: string
  updatedAt: string
}

function toAttempt(r: Row): QrPaymentAttempt {
  const s = str(r.status)
  return {
    oid: str(r.oid),
    orderId: str(r.order_id),
    amount: num(r.amount),
    status: (['started', 'approved', 'failed', 'unverified', 'duplicate', 'refunded'].includes(s) ? s : 'started') as QrPaymentAttempt['status'],
    error: strOrNull(r.error),
    authCode: strOrNull(r.auth_code),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at ?? r.created_at),
  }
}

export async function createPaymentAttempt(orderId: string, amount: number): Promise<string> {
  const oid = `${QR_PAYMENT_OID_PREFIX}${randomUUID()}`
  const { error } = await supabase.from('qr_order_payments').insert({ oid, order_id: orderId, amount, status: 'started' })
  if (error) fail('ödeme denemesi kaydedilemedi', error)
  return oid
}

export async function getPaymentAttempt(oid: string): Promise<QrPaymentAttempt | null> {
  const { data, error } = await supabase.from('qr_order_payments').select('*').eq('oid', oid).maybeSingle()
  if (error) fail('ödeme denemesi okunamadı', error)
  return data ? toAttempt(data as Row) : null
}

export async function updatePaymentAttempt(oid: string, patch: Row, onlyIfStatus?: QrPaymentAttempt['status'][]): Promise<boolean> {
  let q = supabase.from('qr_order_payments').update({ ...patch, updated_at: new Date().toISOString() }).eq('oid', oid)
  if (onlyIfStatus?.length) q = q.in('status', onlyIfStatus)
  const { data, error } = await q.select('oid')
  if (error) fail('ödeme denemesi güncellenemedi', error)
  return (data ?? []).length > 0
}

export async function listPaymentAttempts(statuses: QrPaymentAttempt['status'][], limit = 100): Promise<QrPaymentAttempt[]> {
  const { data, error } = await supabase
    .from('qr_order_payments')
    .select('*')
    .in('status', statuses)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) fail('ödeme denemeleri okunamadı', error)
  return (data ?? []).map((r) => toAttempt(r as Row))
}

export async function listPaymentAttemptsForOrder(orderId: string): Promise<QrPaymentAttempt[]> {
  const { data, error } = await supabase
    .from('qr_order_payments')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: true })
  if (error) fail('ödeme denemeleri okunamadı', error)
  return (data ?? []).map((r) => toAttempt(r as Row))
}

/** Satır sayısı (yalnızca başlık; veri taşımaz). */
export async function countOrders(filter: { statuses?: QrOrderStatus[]; paymentStatuses?: QrPaymentStatus[]; refundStatuses?: QrRefundStatus[] }): Promise<number> {
  let q = supabase.from('qr_orders').select('id', { count: 'exact', head: true })
  if (filter.statuses?.length) q = q.in('status', filter.statuses)
  if (filter.paymentStatuses?.length) q = q.in('payment_status', filter.paymentStatuses)
  if (filter.refundStatuses?.length) q = q.in('refund_status', filter.refundStatuses)
  const { count, error } = await q
  if (error) fail('sipariş sayısı okunamadı', error)
  return count ?? 0
}

export async function countPaymentAttempts(statuses: QrPaymentAttempt['status'][]): Promise<number> {
  const { count, error } = await supabase.from('qr_order_payments').select('oid', { count: 'exact', head: true }).in('status', statuses)
  if (error) fail('ödeme denemesi sayısı okunamadı', error)
  return count ?? 0
}
