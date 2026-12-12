import type { QrLocationKind, QrOrderStatus, QrPaymentStatus, QrRefundStatus, QrStation } from './config'

export type QrLocation = {
  id: string
  code: string
  section: string
  deck: string | null
  kind: QrLocationKind
  label: string
  isActive: boolean
  orderingEnabled: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type QrMenuSettings = {
  orderingEnabled: boolean
  closedMessage: string | null
  stationMap: Record<string, QrStation>
  updatedAt: string | null
  updatedBy: string | null
}

export type QrOrderItem = {
  id: string
  itemId: string
  title: string
  titleDisplay: string | null
  category: string
  station: QrStation
  unitPrice: number
  qty: number
  lineTotal: number
  note: string | null
  readyAt: string | null
  readyBy: string | null
}

export type QrStationState = 'new' | 'preparing' | 'ready'

/** Personel ve yönetim ekranlarının gördüğü sipariş (ödeme anahtarı / token yok). */
export type QrOrder = {
  id: string
  orderNo: number | null
  locationId: string | null
  locationCode: string
  location: { section: string; deck: string | null; kind: string | null; label: string; name: string }
  locale: string
  note: string | null
  itemCount: number
  total: number
  status: QrOrderStatus
  paymentStatus: QrPaymentStatus
  refundStatus: QrRefundStatus
  paidAt: string | null
  createdAt: string
  updatedAt: string
  preparingAt: string | null
  readyAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
  refund: {
    amount: number | null
    method: string | null
    note: string | null
    error: string | null
    at: string | null
    by: string | null
  }
  payment: { oid: string | null; authCode: string | null; error: string | null }
  stationStarted: Record<QrStation, string | null>
  stations: Partial<Record<QrStation, QrStationState>>
  items: QrOrderItem[]
}

export type QrOrderEvent = {
  id: number
  orderId: string
  at: string
  action: string
  fromStatus: string | null
  toStatus: string | null
  detail: string | null
  actorType: string
  actorName: string | null
  actorRole: string | null
}

/** Müşterinin takip ekranında gördüğü (başka hiçbir müşteri bilgisi yok). */
export type QrCustomerOrder = {
  id: string
  orderNo: number | null
  locationCode: string
  locationName: string
  status: QrOrderStatus
  paymentStatus: QrPaymentStatus
  refundStatus: QrRefundStatus
  total: number
  note: string | null
  createdAt: string
  paidAt: string | null
  preparingAt: string | null
  readyAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  /** itemId: "Tekrar sipariş ver" için menüdeki ürün (herkese açık Sanity id). */
  items: { itemId: string; title: string; qty: number; unitPrice: number; lineTotal: number; note: string | null }[]
}

/** Müşteri menüsündeki ürün (sipariş için gerekenler). */
export type QrMenuProduct = {
  id: string
  title: string
  category: string
  price: number
  available: boolean
}

export type QrActor = {
  type: 'system' | 'customer' | 'staff' | 'admin'
  id?: string | null
  name?: string | null
  role?: string | null
}
