import { timingSafeEqual } from 'node:crypto'
import { todayStrIstanbul } from '@/lib/istanbulTime'
import {
  QR_LIMITS,
  QR_ORDER_STATUS_LABELS,
  QR_STATION_LABELS,
  stationForCategory,
  type QrOrderStatus,
  type QrStation,
} from './config'
import {
  getLocationByCode,
  getOrder,
  getOrderSecret,
  getSettings,
  getSoldOutIds,
  insertPendingOrder,
  logOrderEvent,
  setItemsReady,
  updateOrderIf,
  findOrderIdByClientKey,
  type NewOrderLine,
} from './db'
import { displayTitle, getFreshMenuItems, type QrMenuLocale } from './menu'
import type { QrActor, QrLocation, QrOrder } from './types'

export class QrOrderError extends Error {
  constructor(
    public code:
      | 'location_not_found'
      | 'ordering_closed'
      | 'invalid_cart'
      | 'sold_out'
      | 'too_large'
      | 'not_found'
      | 'forbidden'
      | 'expired'
      | 'conflict',
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

/** Kontrol karakterlerini atar, boşlukları sadeleştirir. */
export function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const s = v
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
  return s || null
}

export function safeTokenEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb)
}

/** Sipariş alımı açık mı: genel anahtar + konum anahtarı. Menü kapalıyken de görüntülenir. */
export async function orderingState(location: QrLocation): Promise<{ open: boolean; message: string | null }> {
  const settings = await getSettings()
  if (!location.isActive) return { open: false, message: null }
  if (!settings.orderingEnabled) return { open: false, message: settings.closedMessage }
  if (!location.orderingEnabled) return { open: false, message: null }
  return { open: true, message: null }
}

export type CartLineInput = { id: string; qty: number; note?: string | null }

/**
 * Sepetten ödeme bekleyen sipariş oluşturur. Fiyat ve stok Sanity'deki güncel veriden,
 * sunucuda hesaplanır; istemciden gelen fiyat hiç kullanılmaz. Aynı clientKey ikinci kez
 * gelirse (bağlantı koptu, düğmeye iki kez basıldı) yeni sipariş açılmaz, ilki döner.
 */
export async function createOrderFromCart(input: {
  code: string
  lines: unknown
  note: unknown
  locale: QrMenuLocale
  clientKey: unknown
}): Promise<{ orderId: string; token: string; order: QrOrder; priceChanged: boolean }> {
  const clientKey = typeof input.clientKey === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(input.clientKey) ? input.clientKey : null
  if (!clientKey) throw new QrOrderError('invalid_cart', 'Geçersiz istek.')

  const location = await getLocationByCode(input.code)
  if (!location || !location.isActive) throw new QrOrderError('location_not_found', 'Bu QR kod geçerli değil.')

  const existingId = await findOrderIdByClientKey(clientKey)
  if (existingId) {
    const secret = await getOrderSecret(existingId)
    const order = await getOrder(existingId)
    if (secret && order && order.locationCode === location.code) {
      return { orderId: order.id, token: secret.accessToken, order, priceChanged: false }
    }
    throw new QrOrderError('conflict', 'Geçersiz istek.')
  }

  const state = await orderingState(location)
  if (!state.open) throw new QrOrderError('ordering_closed', state.message || 'Şu anda online sipariş alınmıyor.')

  if (!Array.isArray(input.lines) || input.lines.length === 0) throw new QrOrderError('invalid_cart', 'Sepetiniz boş.')
  if (input.lines.length > QR_LIMITS.maxLines) throw new QrOrderError('too_large', 'Sepette çok fazla ürün var.')

  // Aynı ürün + aynı not tek satır.
  const merged = new Map<string, { id: string; qty: number; note: string | null; clientPrice: number | null }>()
  for (const raw of input.lines) {
    if (!raw || typeof raw !== 'object') throw new QrOrderError('invalid_cart', 'Geçersiz sepet.')
    const o = raw as Record<string, unknown>
    const id = typeof o.id === 'string' && /^[A-Za-z0-9._-]{1,128}$/.test(o.id) ? o.id : null
    const qty = Number(o.qty)
    if (!id || !Number.isInteger(qty) || qty < 1 || qty > QR_LIMITS.maxQtyPerLine) {
      throw new QrOrderError('invalid_cart', 'Geçersiz sepet.')
    }
    const note = cleanText(o.note, QR_LIMITS.lineNoteMax)
    const clientPrice = Number.isFinite(Number(o.price)) ? Number(o.price) : null
    const key = `${id}\u0000${note ?? ''}`
    const prev = merged.get(key)
    if (prev) prev.qty = Math.min(QR_LIMITS.maxQtyPerLine, prev.qty + qty)
    else merged.set(key, { id, qty, note, clientPrice })
  }

  const lines = Array.from(merged.values())
  const [menu, soldOut, settings] = await Promise.all([
    getFreshMenuItems(Array.from(new Set(lines.map((l) => l.id)))),
    getSoldOutIds(),
    getSettings(),
  ])

  const unavailable = lines.filter((l) => !menu.get(l.id) || !menu.get(l.id)!.inStock || soldOut.has(l.id)).map((l) => l.id)
  if (unavailable.length) {
    throw new QrOrderError('sold_out', 'Sepetinizdeki bazı ürünler şu anda satışta değil.', { ids: Array.from(new Set(unavailable)) })
  }

  let priceChanged = false
  const orderLines: NewOrderLine[] = await Promise.all(
    lines.map(async (l) => {
      const item = menu.get(l.id)!
      if (l.clientPrice != null && Math.abs(l.clientPrice - item.price) > 0.001) priceChanged = true
      return {
        itemId: item.id,
        title: item.title,
        titleDisplay: await displayTitle(item.title, input.locale),
        category: item.category,
        station: stationForCategory(item.category, settings.stationMap),
        unitPrice: item.price,
        qty: l.qty,
        note: l.note,
      }
    }),
  )
  const total = orderLines.reduce((s, l) => s + l.unitPrice * l.qty, 0)
  if (total > QR_LIMITS.maxTotal) throw new QrOrderError('too_large', 'Sipariş tutarı çok yüksek. Lütfen birkaç siparişe bölün.')

  const created = await insertPendingOrder({
    location,
    clientKey,
    locale: input.locale,
    note: cleanText(input.note, QR_LIMITS.orderNoteMax),
    lines: orderLines,
  })
  const order = await getOrder(created.id)
  if (!order) throw new Error('[qrMenu] sipariş okunamadı')
  await logOrderEvent(order.id, 'created', { type: 'customer' }, { to: 'awaiting_payment', detail: `${order.itemCount} ürün · ${order.total} TL` })
  return { orderId: order.id, token: created.accessToken, order, priceChanged }
}

/** Müşteri erişimi: sipariş id + takip anahtarı. */
export async function authorizeCustomerOrder(orderId: string, token: unknown) {
  const secret = await getOrderSecret(orderId)
  if (!secret || typeof token !== 'string' || !safeTokenEqual(token, secret.accessToken)) {
    throw new QrOrderError('not_found', 'Sipariş bulunamadı.')
  }
  return secret
}

export function isPendingOrderExpired(createdAt: string): boolean {
  const t = Date.parse(createdAt)
  return !Number.isFinite(t) || Date.now() - t > QR_LIMITS.pendingOrderTtlMin * 60_000
}

// ─── Ödeme onayı ───────────────────────────────────────────────────────────────

/**
 * Ödeme bekleyen siparişi ödendi yapar (personel ekranına bu anda düşer). Koşullu güncelleme:
 * aynı ödeme için banka iki kez bildirim gönderse de sipariş bir kez işlenir.
 */
export async function markOrderPaid(
  orderId: string,
  payment: { oid: string; authCode?: string; hostRefNum?: string; transId?: string },
  actor: QrActor,
  detail?: string,
): Promise<QrOrder | null> {
  const now = new Date().toISOString()
  const updated = await updateOrderIf(
    orderId,
    { status: ['awaiting_payment'], paymentStatus: ['pending', 'failed', 'unverified'] },
    {
      payment_status: 'paid',
      status: 'new',
      paid_at: now,
      business_date: todayStrIstanbul(),
      payment_oid: payment.oid,
      auth_code: payment.authCode || null,
      host_ref_num: payment.hostRefNum || null,
      trans_id: payment.transId || null,
      payment_error: null,
    },
  )
  if (updated) {
    await logOrderEvent(orderId, 'paid', actor, { from: 'awaiting_payment', to: 'new', detail: detail ?? `Banka onayı · ${payment.oid}` })
  }
  return updated
}

// ─── Personel işlemleri ────────────────────────────────────────────────────────

const ACTIVE: QrOrderStatus[] = ['new', 'preparing', 'ready']

async function requireActiveOrder(orderId: string): Promise<QrOrder> {
  const order = await getOrder(orderId)
  if (!order || order.paymentStatus !== 'paid') throw new QrOrderError('not_found', 'Sipariş bulunamadı.')
  if (!ACTIVE.includes(order.status)) throw new QrOrderError('conflict', `Sipariş ${QR_ORDER_STATUS_LABELS[order.status].toLowerCase()}.`)
  return order
}

/** Ürünlerin hazır olma durumuna göre ana durumu günceller (hazırlanıyor ↔ teslime hazır). */
async function syncStatusFromItems(orderId: string, actor: QrActor): Promise<QrOrder | null> {
  const order = await getOrder(orderId)
  if (!order || !ACTIVE.includes(order.status)) return order
  const allReady = order.items.length > 0 && order.items.every((i) => i.readyAt)
  const anyProgress = order.items.some((i) => i.readyAt) || Boolean(order.stationStarted.bar || order.stationStarted.kitchen)
  const now = new Date().toISOString()
  if (allReady && order.status !== 'ready') {
    const u = await updateOrderIf(orderId, { status: ['new', 'preparing'] }, { status: 'ready', ready_at: now, ...(order.preparingAt ? {} : { preparing_at: now }) })
    if (u) await logOrderEvent(orderId, 'status', actor, { from: order.status, to: 'ready', detail: 'Tüm ürünler hazır' })
    return u ?? (await getOrder(orderId))
  }
  if (!allReady && order.status === 'ready') {
    const u = await updateOrderIf(orderId, { status: ['ready'] }, { status: 'preparing', ready_at: null })
    if (u) await logOrderEvent(orderId, 'status', actor, { from: 'ready', to: 'preparing', detail: 'Hazır işareti geri alındı' })
    return u ?? (await getOrder(orderId))
  }
  if (!allReady && anyProgress && order.status === 'new') {
    const u = await updateOrderIf(orderId, { status: ['new'] }, { status: 'preparing', preparing_at: now })
    if (u) await logOrderEvent(orderId, 'status', actor, { from: 'new', to: 'preparing' })
    return u ?? (await getOrder(orderId))
  }
  return order
}

function assertStation(order: QrOrder, station: QrStation, allowed: QrStation[]) {
  if (!allowed.includes(station)) throw new QrOrderError('forbidden', `${QR_STATION_LABELS[station]} siparişleri için yetkiniz yok.`)
  if (!order.items.some((i) => i.station === station)) throw new QrOrderError('conflict', `Bu siparişte ${QR_STATION_LABELS[station].toLowerCase()} ürünü yok.`)
}

export async function startStation(orderId: string, station: QrStation, allowed: QrStation[], actor: QrActor): Promise<QrOrder | null> {
  const order = await requireActiveOrder(orderId)
  assertStation(order, station, allowed)
  if (!order.stationStarted[station]) {
    const col = station === 'bar' ? 'bar_started_at' : 'kitchen_started_at'
    await updateOrderIf(orderId, { status: ACTIVE }, { [col]: new Date().toISOString() })
    await logOrderEvent(orderId, 'station_start', actor, { detail: `${QR_STATION_LABELS[station]} hazırlamaya başladı` })
  }
  return syncStatusFromItems(orderId, actor)
}

export async function setItemReady(
  orderId: string,
  itemId: string,
  ready: boolean,
  allowed: QrStation[],
  actor: QrActor,
): Promise<QrOrder | null> {
  const order = await requireActiveOrder(orderId)
  const item = order.items.find((i) => i.id === itemId)
  if (!item) throw new QrOrderError('not_found', 'Ürün bulunamadı.')
  assertStation(order, item.station, allowed)
  await setItemsReady(orderId, [itemId], item.station, ready, actor.name ?? '')
  await logOrderEvent(orderId, ready ? 'item_ready' : 'item_unready', actor, { detail: `${item.qty} × ${item.title}` })
  return syncStatusFromItems(orderId, actor)
}

export async function markStationReady(orderId: string, station: QrStation, allowed: QrStation[], actor: QrActor): Promise<QrOrder | null> {
  const order = await requireActiveOrder(orderId)
  assertStation(order, station, allowed)
  await setItemsReady(orderId, 'all', station, true, actor.name ?? '')
  await logOrderEvent(orderId, 'station_ready', actor, { detail: `${QR_STATION_LABELS[station]}: tüm ürünler hazır` })
  return syncStatusFromItems(orderId, actor)
}

export async function markDelivered(orderId: string, actor: QrActor, opts: { force?: boolean } = {}): Promise<QrOrder | null> {
  const order = await requireActiveOrder(orderId)
  if (order.status !== 'ready' && !opts.force) {
    throw new QrOrderError('conflict', 'Sipariş henüz teslime hazır değil.')
  }
  const now = new Date().toISOString()
  const u = await updateOrderIf(orderId, { status: ACTIVE }, { status: 'delivered', delivered_at: now, ...(order.readyAt ? {} : { ready_at: now }) })
  if (u) {
    if (order.status !== 'ready') await setItemsReady(orderId, 'all', null, true, actor.name ?? '')
    await logOrderEvent(orderId, 'status', actor, { from: order.status, to: 'delivered' })
  }
  return u ?? (await getOrder(orderId))
}

/** Yönetici: durumu elle ayarla (iptal hariç; iptal ayrı, gerekçeli). */
export async function setStatusManually(orderId: string, to: 'new' | 'preparing' | 'ready' | 'delivered', actor: QrActor): Promise<QrOrder | null> {
  const order = await getOrder(orderId)
  if (!order || order.paymentStatus !== 'paid') throw new QrOrderError('not_found', 'Sipariş bulunamadı.')
  if (order.status === 'cancelled') throw new QrOrderError('conflict', 'İptal edilmiş sipariş yeniden açılamaz.')
  if (order.status === to) return order
  if (to === 'delivered') return markDelivered(orderId, actor, { force: true })
  const now = new Date().toISOString()
  const patch: Record<string, unknown> = { status: to, delivered_at: null }
  if (to === 'new') Object.assign(patch, { ready_at: null, preparing_at: null, bar_started_at: null, kitchen_started_at: null })
  if (to === 'preparing') Object.assign(patch, { ready_at: null, preparing_at: order.preparingAt ?? now })
  if (to === 'ready') Object.assign(patch, { ready_at: now, preparing_at: order.preparingAt ?? now })
  const u = await updateOrderIf(orderId, { status: ['new', 'preparing', 'ready', 'delivered'] }, patch)
  if (u) {
    if (to === 'ready') await setItemsReady(orderId, 'all', null, true, actor.name ?? '')
    if (to === 'new') await setItemsReady(orderId, 'all', null, false, actor.name ?? '')
    await logOrderEvent(orderId, 'status', actor, { from: order.status, to, detail: 'Elle değiştirildi' })
  }
  return getOrder(orderId)
}

/**
 * İptal. Ödenmiş siparişte iade otomatik yapılmaz: refund_status "İade bekliyor" olur ve
 * yönetici iadeyi ayrıca (bankadan ya da elden) sonuçlandırır.
 */
export async function cancelOrder(orderId: string, reason: string, actor: QrActor): Promise<QrOrder | null> {
  const order = await getOrder(orderId)
  if (!order || order.status === 'awaiting_payment') throw new QrOrderError('not_found', 'Sipariş bulunamadı.')
  if (order.status === 'cancelled') return order
  const u = await updateOrderIf(
    orderId,
    { status: ['new', 'preparing', 'ready', 'delivered'] },
    {
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
      cancel_reason: reason,
      ...(order.paymentStatus === 'paid' && order.refundStatus === 'none' ? { refund_status: 'pending' } : {}),
    },
  )
  if (u) await logOrderEvent(orderId, 'cancel', actor, { from: order.status, to: 'cancelled', detail: reason })
  return u ?? (await getOrder(orderId))
}
