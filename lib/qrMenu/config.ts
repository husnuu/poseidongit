/**
 * QR menü sipariş sistemi: sabitler ve etiketler (sunucu + istemci ortak, gizli bilgi yok).
 * Kurulum: docs/QR_MENU_KURULUM.md
 */

export const QR_STATIONS = ['bar', 'kitchen'] as const
export type QrStation = (typeof QR_STATIONS)[number]

export const QR_STATION_LABELS: Record<QrStation, string> = { bar: 'Bar', kitchen: 'Mutfak' }

/**
 * Kategori → hazırlama istasyonu varsayılanı. Yönetim panelindeki "Stok ve ayarlar"
 * sayfasından kategori bazında değiştirilebilir (qr_menu_settings.station_map).
 * Listede olmayan (yeni eklenen) kategoriler bara gider.
 */
export const DEFAULT_STATION_MAP: Record<string, QrStation> = {
  tatlilar: 'kitchen',
}

export function stationForCategory(category: string, map: Record<string, QrStation> | null | undefined): QrStation {
  const v = map?.[category] ?? DEFAULT_STATION_MAP[category]
  return v === 'kitchen' ? 'kitchen' : 'bar'
}

/** Sanity menuItem kategorileri — Türkçe başlıklar (panel ve raporlar). */
export const QR_CATEGORY_LABELS: Record<string, string> = {
  kokteyller: 'Kokteyller',
  mocktails: 'Mocktails',
  alkollu_icecekler: 'Alkollü içecekler',
  soft_icecekler: 'Soft içecekler',
  siseler: 'Şişeler',
  soguk_kahveler: 'Soğuk kahveler',
  sicak_kahveler: 'Sıcak kahveler',
  premium_caylar: 'Premium çaylar',
  dondurmalar: 'Dondurmalar',
  tatlilar: 'Tatlılar',
}

export function categoryLabel(key: string): string {
  return QR_CATEGORY_LABELS[key] ?? key
}

export const QR_LOCATION_KINDS = ['yatak', 'loca', 'masa', 'sezlong', 'gunes_yatagi', 'sancak', 'iskele', 'diger'] as const
export type QrLocationKind = (typeof QR_LOCATION_KINDS)[number]

export const QR_LOCATION_KIND_LABELS: Record<QrLocationKind, string> = {
  yatak: 'Yatak',
  loca: 'Loca',
  masa: 'Masa',
  sezlong: 'Şezlong',
  gunes_yatagi: 'Güneşlenme yatağı',
  sancak: 'Sancak',
  iskele: 'İskele',
  diger: 'Diğer',
}

export function isQrLocationKind(v: unknown): v is QrLocationKind {
  return typeof v === 'string' && (QR_LOCATION_KINDS as readonly string[]).includes(v)
}

/** Formda öneri olarak çıkar; serbest yazı da kabul edilir. */
export const QR_SECTION_SUGGESTIONS = ['First Class', 'Premium', 'Eco', 'Üçüncü Kat']
export const QR_DECK_SUGGESTIONS = ['1. Kat', '2. Kat', '3. Kat']

/** "First Class – Yatak 04" */
export function locationDisplayName(loc: { section: string; label: string }): string {
  const section = loc.section.trim()
  const label = loc.label.trim()
  return section ? `${section} – ${label}` : label
}

export const QR_ORDER_STATUSES = ['awaiting_payment', 'new', 'preparing', 'ready', 'delivered', 'cancelled'] as const
export type QrOrderStatus = (typeof QR_ORDER_STATUSES)[number]
export const QR_ACTIVE_STATUSES: QrOrderStatus[] = ['new', 'preparing', 'ready']

export const QR_ORDER_STATUS_LABELS: Record<QrOrderStatus, string> = {
  awaiting_payment: 'Ödeme bekleniyor',
  new: 'Yeni sipariş',
  preparing: 'Hazırlanıyor',
  ready: 'Teslime hazır',
  delivered: 'Teslim edildi',
  cancelled: 'İptal edildi',
}

export type QrPaymentStatus = 'pending' | 'paid' | 'failed' | 'unverified'
export const QR_PAYMENT_STATUS_LABELS: Record<QrPaymentStatus, string> = {
  pending: 'Ödeme bekleniyor',
  paid: 'Ödendi',
  failed: 'Ödeme başarısız',
  unverified: 'Doğrulama bekliyor',
}

export type QrRefundStatus = 'none' | 'pending' | 'refunded' | 'failed'
export const QR_REFUND_STATUS_LABELS: Record<QrRefundStatus, string> = {
  none: '',
  pending: 'İade bekliyor',
  refunded: 'İade edildi',
  failed: 'İade başarısız',
}

/** Sipariş limitleri (kötüye kullanım ve yanlışlıkla dev sepet). */
export const QR_LIMITS = {
  maxLines: 30,
  maxQtyPerLine: 20,
  maxTotal: 50_000,
  lineNoteMax: 120,
  orderNoteMax: 300,
  /** Ödenmemiş sipariş bu süreden sonra ödenemez; müşteri sepetten yeniden başlatır. */
  pendingOrderTtlMin: 45,
}

/** Bekleyen siparişin vurgulanması (dakika). */
export const QR_WAIT_WARN_MIN = 10
export const QR_WAIT_LATE_MIN = 20

/** Ekran yenileme aralıkları (ms). */
export const QR_POLL_STAFF_MS = 3000
export const QR_POLL_CUSTOMER_MS = 5000

/** Banka sipariş numarası öneki: ödeme yanıtında rezervasyon ödemelerinden ayırır. */
export const QR_PAYMENT_OID_PREFIX = 'qr-'
export function isQrPaymentOid(oid: string | null | undefined): boolean {
  return typeof oid === 'string' && oid.startsWith(QR_PAYMENT_OID_PREFIX)
}

/** Personel rolleri (staff_users.role) ve yönetici (admin_users ile giriş). */
export type QrOpsRole = 'bar' | 'kitchen' | 'service' | 'manager'
export const QR_OPS_ROLE_LABELS: Record<QrOpsRole, string> = {
  bar: 'Bar',
  kitchen: 'Mutfak',
  service: 'Servis',
  manager: 'Yönetici',
}

export function stationsForRole(role: QrOpsRole): QrStation[] {
  if (role === 'bar') return ['bar']
  if (role === 'kitchen') return ['kitchen']
  if (role === 'manager') return ['bar', 'kitchen']
  return []
}
