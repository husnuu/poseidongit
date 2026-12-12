/**
 * QR menü — tarayıcıda saklanan sepet, ödeme bekleyen sipariş ve geçmiş siparişler.
 * Sayfa yenilense, bağlantı kopsa ya da bankadan dönülse de sepet kaybolmaz; aynı sepet için
 * aynı clientKey kullanıldığından tekrar denemeler ikinci sipariş açmaz.
 */

export type CartLine = { qty: number; note: string }
export type StoredCart = { lines: Record<string, CartLine>; note: string; at: number }
export type PendingOrder = {
  clientKey: string
  signature: string
  createdAt: number
  orderId?: string
  token?: string
}
export type StoredOrderRef = { id: string; token: string; code: string; at: number; orderNo?: number | null }

const CART_TTL_MS = 8 * 60 * 60 * 1000
const PENDING_TTL_MS = 40 * 60 * 1000
const ORDERS_TTL_MS = 18 * 60 * 60 * 1000
const ORDERS_KEY = 'poseidon-qr-orders'

const cartKey = (code: string) => `poseidon-qr-cart:${code}`
const pendingKey = (code: string) => `poseidon-qr-pending:${code}`

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value == null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* gizli sekme / dolu depolama: sepet yalnızca bellekte kalır */
  }
}

export function loadCart(code: string): StoredCart {
  const c = read<StoredCart>(cartKey(code))
  if (!c || typeof c !== 'object' || !c.lines || Date.now() - (c.at || 0) > CART_TTL_MS) return { lines: {}, note: '', at: Date.now() }
  const lines: Record<string, CartLine> = {}
  for (const [id, l] of Object.entries(c.lines)) {
    const qty = Number(l?.qty)
    if (Number.isInteger(qty) && qty > 0) lines[id] = { qty, note: typeof l.note === 'string' ? l.note : '' }
  }
  return { lines, note: typeof c.note === 'string' ? c.note : '', at: c.at }
}

export function saveCart(code: string, cart: StoredCart) {
  write(cartKey(code), Object.keys(cart.lines).length || cart.note ? { ...cart, at: Date.now() } : null)
}

export function cartSignature(cart: StoredCart): string {
  const lines = Object.entries(cart.lines)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, l]) => `${id}:${l.qty}:${l.note.trim()}`)
  return `${lines.join('|')}#${cart.note.trim()}`
}

export function loadPending(code: string): PendingOrder | null {
  const p = read<PendingOrder>(pendingKey(code))
  if (!p || typeof p.clientKey !== 'string' || Date.now() - (p.createdAt || 0) > PENDING_TTL_MS) return null
  return p
}

export function savePending(code: string, p: PendingOrder | null) {
  write(pendingKey(code), p)
}

export function newClientKey(): string {
  const bytes = new Uint8Array(18)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function loadOrderRefs(code?: string): StoredOrderRef[] {
  const list = read<StoredOrderRef[]>(ORDERS_KEY)
  if (!Array.isArray(list)) return []
  return list.filter((o) => o && typeof o.id === 'string' && typeof o.token === 'string' && Date.now() - (o.at || 0) < ORDERS_TTL_MS && (!code || o.code === code))
}

export function rememberOrder(ref: StoredOrderRef) {
  const list = loadOrderRefs().filter((o) => o.id !== ref.id)
  list.unshift(ref)
  write(ORDERS_KEY, list.slice(0, 20))
}

/** Ödenen sipariş bu sepetten geldiyse sepeti ve bekleyen siparişi temizle. */
export function clearCartIfPaid(code: string, orderId: string) {
  const p = loadPending(code)
  if (p?.orderId === orderId) {
    savePending(code, null)
    write(cartKey(code), null)
  }
}
