/** Admin panelinde kullanılan rezervasyon satırı (API'den gelen + tourCoverImageUrl). */
export type BookingStatus = 'pending' | 'paid' | 'failed' | 'cancelled'

export interface SelectedExtraForAdmin {
  key: string
  title: string
  unitPrice: number
  priceType: 'perPerson' | 'total'
  quantity: number
  lineTotal: number
  /** Müşterinin girdiği ek bilgi (örn. otel adı). */
  note?: string
}

export interface AdminBookingRow {
  id: string
  tourId: string
  tourTitle: string
  tourCoverImageUrl?: string | null
  date: string
  time?: string
  customer: {
    firstName: string
    lastName: string
    email: string
    phone: string
    note?: string
  }
  additionalTravelers?: { firstName: string; lastName: string; mealPreference?: { key: string; label: string } }[]
  counts: { adult: number; child: number; infant: number }
  classId: string
  className: string
  /** First Class localar (L1–L10). Eski tek loca için firstClassLoca da olabilir. */
  firstClassLocas?: string[]
  firstClassLoca?: string
  /** Rezervasyonda seçilen ekstra hizmetler (Sanity `tour.extras`). */
  selectedExtras?: SelectedExtraForAdmin[]
  totalPrice: number
  unitPrice?: number
  currency: string
  status: BookingStatus
  createdAt: string | null
  adminNote?: string | null
  meetingPoint?: string
  mealPreference?: { key: string; label: string; counts?: Array<{ key: string; label: string; count: number }> }
  source?: string
  manualSource?: string | null
  createdByAdmin?: boolean
  reference?: string | null
  /** Secure token for voucher/ticket links. Required for new bookings. */
  accessToken?: string | null
  paymentStatus?: string | null
  nestpayAuthCode?: string | null
  nestpayHostRefNum?: string | null
  nestpayTransId?: string | null
  paidAt?: string | null
  paymentLastError?: string | null
  paymentVerificationStatus?: string | null
  /** refunded | partial_refunded | refund_failed | null */
  refundStatus?: string | null
  refundAmount?: number | null
  refundedAt?: string | null
  refundTransId?: string | null
  refundError?: string | null
  /** void | credit */
  refundType?: string | null
  refundReason?: string | null
  refundedBy?: string | null
  /** Müşterinin iade talebi gönderdiği zaman damgası. */
  refundRequestedAt?: string | null
  /** Satışı yapan (web / biletçi / ofis) ve tahsilat dökümü. */
  staff?: import('@/lib/staff/bookingMoney').AdminStaffInfo
}

export const MANUAL_SOURCE_LABELS: Record<string, string> = {
  web: 'Web',
  manual: 'Manuel',
  physical: 'Fiziksel satış',
  office: 'Ofis',
  phone: 'Telefon',
  whatsapp: 'WhatsApp',
  agency: 'Acente',
  other: 'Diğer',
}

export interface BookingsStats {
  totalBookings: number
  todayBookings: number
  totalRevenue: number
  todayOccupancy: number
  currency: string
  onlineBookings?: number
  manualBookings?: number
}

export interface TourOption {
  id: string
  title: string
  slug: string | null
}

export interface DayOccupancyData {
  date: string
  capacity: number
  booked: number
  remaining: number
  percent: number
  byClass?: Record<string, { capacity: number; booked: number; remaining: number }>
  /** First Class: o gün dolu loca numaraları (L1–L10). */
  firstClassLocasBooked?: string[]
}
