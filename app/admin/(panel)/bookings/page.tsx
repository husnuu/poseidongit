'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Link2, Plus } from 'lucide-react'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import BookingsSummaryCards from '@/components/admin/bookings/BookingsSummaryCards'
import BookingsFilterBar from '@/components/admin/bookings/BookingsFilterBar'
import BookingsTable from '@/components/admin/bookings/BookingsTable'
import OccupancyCalendar from '@/components/admin/bookings/OccupancyCalendar'
import DayOccupancyDrawer from '@/components/admin/bookings/DayOccupancyDrawer'
import BookingDetailModal from '@/components/admin/bookings/BookingDetailModal'
import ManualBookingDrawer from '@/components/admin/bookings/ManualBookingDrawer'
import PaymentLinkDrawer from '@/components/admin/bookings/PaymentLinkDrawer'
import PendingRefundRequestsCard from '@/components/admin/bookings/PendingRefundRequestsCard'
import { useAdminAuth } from '@/components/admin/AdminAuthContext'
import { adminFetchInit } from '@/lib/adminRequestInit'
import { normalizeAdditionalTravelersFromStorage } from '@/lib/bookingAdditionalTravelers'
import { normalizeMealPreferenceColumn } from '@/lib/bookingsSupabase'
import type {
  AdminBookingRow,
  BookingsStats,
  TourOption,
  DayOccupancyData,
  BookingStatus,
} from '@/types/adminBookings'

const DEJA_VU_SANS_URL = '/api/admin/font/dejavu-sans'
let cachedFontBase64: string | null = null

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

const FONT_VFS_NAME = 'DejaVuSans.ttf'
const FONT_DISPLAY_NAME = 'DejaVuSans'

async function loadTurkishFont(doc: jsPDF, adminEmail?: string): Promise<void> {
  if (cachedFontBase64) {
    doc.addFileToVFS(FONT_VFS_NAME, cachedFontBase64)
    doc.addFont(FONT_VFS_NAME, FONT_DISPLAY_NAME, 'normal', undefined, 'Identity-H')
    doc.setFont(FONT_DISPLAY_NAME, 'normal')
    return
  }
  const res = await fetch(
    DEJA_VU_SANS_URL,
    adminFetchInit({}, { adminEmail: adminEmail ?? null })
  )
  if (!res.ok) throw new Error('Font yüklenemedi')
  const ab = await res.arrayBuffer()
  cachedFontBase64 = arrayBufferToBase64(ab)
  doc.addFileToVFS(FONT_VFS_NAME, cachedFontBase64)
  doc.addFont(FONT_VFS_NAME, FONT_DISPLAY_NAME, 'normal', undefined, 'Identity-H')
  doc.setFont(FONT_DISPLAY_NAME, 'normal')
}

const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Beklemede',
  paid: 'Ödendi',
  failed: 'Ödeme başarısız',
  cancelled: 'İptal',
}

function getUniqueClassNames(bookings: AdminBookingRow[]): string[] {
  const set = new Set(bookings.map((b) => b.className).filter(Boolean))
  return Array.from(set).sort()
}

function sortBookingsAlphabeticallyByPassenger(bookings: AdminBookingRow[]): AdminBookingRow[] {
  return [...bookings].sort((a, b) => {
    const label = (row: AdminBookingRow) =>
      `${row.customer.lastName} ${row.customer.firstName}`.trim().toLocaleLowerCase('tr-TR')
    return label(a).localeCompare(label(b), 'tr-TR', { sensitivity: 'base' })
  })
}

async function exportToPdf(
  bookings: AdminBookingRow[],
  dateLabel: string,
  classLabel: string,
  tourLabel: string,
  adminEmail?: string
): Promise<void> {
  const sortedBookings = sortBookingsAlphabeticallyByPassenger(bookings)

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  await loadTurkishFont(doc, adminEmail)

  const pageW = doc.internal.pageSize.getWidth()
  const margin = 12
  const topBandH = 16
  const metaBlockH = 11
  const metaTop = topBandH + 6

  // Üst başlık — koyu şerit
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, pageW, topBandH, 'F')
  doc.setFillColor(37, 99, 235)
  doc.rect(0, topBandH - 1.2, pageW, 1.2, 'F')

  doc.setTextColor(248, 250, 252)
  doc.setFont(FONT_DISPLAY_NAME, 'normal')
  doc.setFontSize(13)
  doc.text('Rezervasyon listesi', margin + 2, topBandH - 6)
  doc.setFontSize(8.5)
  doc.setTextColor(148, 163, 184)
  const siteNamePdf = process.env.NEXT_PUBLIC_SITE_NAME || 'Site'
  doc.text(siteNamePdf, pageW - margin - 2 - doc.getTextWidth(siteNamePdf), topBandH - 6)

  // Filtre bilgisi — açık gri blok
  doc.setFillColor(241, 245, 249)
  doc.rect(margin, metaTop - 7, pageW - margin * 2, metaBlockH, 'F')
  doc.setDrawColor(226, 232, 240)
  doc.rect(margin, metaTop - 7, pageW - margin * 2, metaBlockH, 'S')

  doc.setFontSize(8)
  doc.setTextColor(71, 85, 105)
  const filterText = `Yolculara göre A–Z sıralı · Tarih: ${dateLabel || 'Tümü'} · Tur: ${tourLabel || 'Tümü'} · Sınıf: ${classLabel || 'Tümü'} · Kayıt: ${sortedBookings.length}`
  doc.text(filterText, margin + 3, metaTop)

  const head = [
    ['Tarih', 'Tur', 'Ad Soyad', 'E-posta', 'Telefon', 'Kişi', 'Sınıf', 'Toplam', 'Durum'],
  ]
  const body = sortedBookings.map((b) => [
    b.date,
    b.tourTitle,
    `${b.customer.firstName} ${b.customer.lastName}`,
    b.customer.email || '—',
    b.customer.phone || '—',
    String(b.counts.adult + b.counts.child + b.counts.infant),
    b.className,
    `${b.totalPrice.toLocaleString('tr-TR')} ${b.currency}`,
    STATUS_LABELS[b.status] ?? b.status,
  ])

  const startY = metaTop + metaBlockH + 4
  doc.setFont(FONT_DISPLAY_NAME, 'normal')

  autoTable(doc, {
    head,
    body,
    startY,
    theme: 'striped',
    styles: {
      fontSize: 8.5,
      font: FONT_DISPLAY_NAME,
      fontStyle: 'normal',
      cellPadding: { top: 3.5, right: 4, bottom: 3.5, left: 4 },
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: { top: 0.08, bottom: 0.08, left: 0.08, right: 0.08 },
      valign: 'middle',
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      font: FONT_DISPLAY_NAME,
      fontStyle: 'normal',
      fontSize: 8,
      cellPadding: { top: 4, right: 4, bottom: 4, left: 4 },
      lineColor: [226, 232, 240],
      lineWidth: { top: 0.12, bottom: 0.15, left: 0.08, right: 0.08 },
    },
    alternateRowStyles: { fillColor: [252, 252, 253] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 36 },
      2: { cellWidth: 34 },
      3: { cellWidth: 41 },
      4: { cellWidth: 28 },
      5: { cellWidth: 11, halign: 'center' },
      6: { cellWidth: 22 },
      7: { cellWidth: 26, halign: 'right' },
      8: { cellWidth: 21 },
    },
    margin: { left: margin, right: margin },
    didDrawPage: (data) => {
      doc.setDrawColor(241, 245, 249)
      const pageH = doc.internal.pageSize.getHeight()
      doc.line(margin, pageH - 13, pageW - margin, pageH - 13)

      doc.setFontSize(7.5)
      doc.setTextColor(148, 163, 184)
      doc.text(
        `Çıktı: ${new Date().toLocaleString('tr-TR')} · Sayfa ${data.pageNumber}`,
        margin + 2,
        pageH - 7
      )
    },
    willDrawCell: () => {
      doc.setFont(FONT_DISPLAY_NAME, 'normal')
    },
  })

  const dateStr = new Date().toISOString().slice(0, 10)
  doc.save(`rezervasyonlar_${dateStr}.pdf`)
}

function exportToCsv(bookings: AdminBookingRow[]): void {
  const headers = [
    'Tarih',
    'Tur',
    'Ad',
    'Soyad',
    'E-posta',
    'Telefon',
    'Yetişkin',
    'Çocuk',
    'Bebek',
    'Sınıf',
    'Toplam',
    'Para Birimi',
    'Durum',
    'Yemek tercihi',
    'Oluşturulma',
  ]
  const rows = bookings.map((b) => [
    b.date,
    b.tourTitle,
    b.customer.firstName,
    b.customer.lastName,
    b.customer.email ?? '',
    b.customer.phone ?? '',
    String(b.counts.adult),
    String(b.counts.child),
    String(b.counts.infant),
    b.className,
    String(b.totalPrice),
    b.currency,
    STATUS_LABELS[b.status] ?? b.status,
    b.mealPreference?.label?.trim() ?? '',
    b.createdAt ?? '',
  ])
  const escape = (s: string) => {
    const t = String(s).replace(/"/g, '""')
    return t.includes(',') || t.includes('"') || t.includes('\n') ? `"${t}"` : t
  }
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `rezervasyonlar_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function getManageUrl(bookingId: string): string {
  if (typeof window === 'undefined') return ''
  return `${window.location.origin}/rezervasyon/yonet?bookingId=${encodeURIComponent(bookingId)}`
}

function getVoucherPdfUrl(bookingId: string, accessToken?: string | null): string {
  if (typeof window === 'undefined') return ''
  const base = window.location.origin
  if (accessToken?.trim()) {
    const params = new URLSearchParams()
    params.set('bookingId', bookingId)
    params.set('token', accessToken.trim())
    params.set('download', '1')
    return `${base}/api/voucher/access?${params.toString()}`
  }
  const params = new URLSearchParams()
  params.set('bookingId', bookingId)
  params.set('download', '1')
  return `${base}/api/voucher?${params.toString()}`
}

type SortKey = 'date' | 'totalPrice' | 'createdAt' | 'tourTitle'

const PAGE_SIZE = 20
const FETCH_TIMEOUT_MS = 20_000

function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeout?: number } = {}
): Promise<Response> {
  const { timeout = FETCH_TIMEOUT_MS, ...fetchOptions } = options
  const controller = new AbortController()
  const id = setTimeout(() => controller.abort(), timeout)
  return fetch(url, { ...fetchOptions, signal: controller.signal }).finally(() =>
    clearTimeout(id)
  )
}

export default function AdminBookingsPage() {
  const router = useRouter()
  const { initializing: authInitializing, isAdmin, signOutAll, user } = useAdminAuth()
  const adminEmailHeader = user?.email?.trim().toLowerCase() ?? ''
  const [bookings, setBookings] = useState<AdminBookingRow[]>([])
  const [stats, setStats] = useState<BookingsStats | null>(null)
  const [tours, setTours] = useState<TourOption[]>([])
  const [occupancyDays, setOccupancyDays] = useState<DayOccupancyData[]>([])
  const [occupancyError, setOccupancyError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [statsLoading, setStatsLoading] = useState(false)
  const [occupancyLoading, setOccupancyLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [tourIdFilter, setTourIdFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('createdAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [manualDrawerOpen, setManualDrawerOpen] = useState(false)
  const [paymentLinkOpen, setPaymentLinkOpen] = useState(false)
  const [nextStartAfter, setNextStartAfter] = useState<string | null>(null)
  const [pdfExporting, setPdfExporting] = useState(false)
  const [csvExporting, setCsvExporting] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [detailBooking, setDetailBooking] = useState<AdminBookingRow | null>(null)
  const [dayDrawerOpen, setDayDrawerOpen] = useState(false)
  const [selectedDay, setSelectedDay] = useState<DayOccupancyData | null>(null)
  const [occupancyTourId, setOccupancyTourId] = useState('')
  const [occupancyClassFilter, setOccupancyClassFilter] = useState('all')
  const [occupancyMonth, setOccupancyMonth] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [currentPage, setCurrentPage] = useState(1)

  const uniqueClassNames = useMemo(() => getUniqueClassNames(bookings), [bookings])

  const filteredBookings = useMemo(() => {
    let list = bookings
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      list = list.filter(
        (b) =>
          `${b.customer.firstName} ${b.customer.lastName}`.toLowerCase().includes(q) ||
          (b.customer.phone ?? '').toLowerCase().includes(q) ||
          b.tourTitle.toLowerCase().includes(q) ||
          (b.customer.email ?? '').toLowerCase().includes(q)
      )
    }
    return list
  }, [bookings, searchQuery])

  const sortedFilteredBookings = useMemo(() => {
    const arr = [...filteredBookings]
    arr.sort((a, b) => {
      let va: string | number = 0
      let vb: string | number = 0
      switch (sortKey) {
        case 'date':
          va = a.date
          vb = b.date
          break
        case 'totalPrice':
          va = a.totalPrice
          vb = b.totalPrice
          break
        case 'createdAt':
          va = a.createdAt || ''
          vb = b.createdAt || ''
          break
        case 'tourTitle':
          va = a.tourTitle
          vb = b.tourTitle
          break
        default:
          return 0
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return arr
  }, [filteredBookings, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(sortedFilteredBookings.length / PAGE_SIZE))
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return sortedFilteredBookings.slice(start, start + PAGE_SIZE)
  }, [sortedFilteredBookings, currentPage])

  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, dateFrom, dateTo, classFilter, tourIdFilter, sourceFilter, searchQuery])

  const bookingsForSelectedDay = useMemo(() => {
    if (!selectedDay?.date || !occupancyTourId) return []
    return bookings.filter(
      (b) => b.date === selectedDay.date && (b.tourId === occupancyTourId || !occupancyTourId)
    )
  }, [bookings, selectedDay?.date, occupancyTourId])

  const selectedTourTitle = useMemo(
    () => tours.find((t) => t.id === occupancyTourId)?.title ?? '',
    [tours, occupancyTourId]
  )

  const fetchBookings = useCallback(
    async (startAfter?: string) => {
      if (!isAdmin) return
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        params.set('limit', dateFrom || dateTo || classFilter || tourIdFilter || sourceFilter ? '500' : '200')
        if (statusFilter) params.set('status', statusFilter)
        if (dateFrom) params.set('dateFrom', dateFrom)
        if (dateTo) params.set('dateTo', dateTo)
        if (classFilter) params.set('className', classFilter)
        if (tourIdFilter)         params.set('tourId', tourIdFilter)
        if (sourceFilter) params.set('source', sourceFilter)
        if (startAfter) params.set('startAfter', startAfter)
        const res = await fetchWithTimeout(
          `/api/admin/bookings?${params}`,
          adminFetchInit({}, { adminEmail: adminEmailHeader || null })
        )
        if (!res.ok) {
          if (res.status === 401) {
            setError('Oturum süresi doldu veya yetki yok. Tekrar giriş yapın.')
            await signOutAll()
            router.replace('/login')
          } else {
            const data = await res.json().catch(() => ({}))
            const errStr = JSON.stringify(data)
            if (res.status === 403 || errStr.includes('permission-denied')) {
              setError('Erişim reddedildi (yetki).')
              await signOutAll()
              router.replace('/login?error=permission')
            } else {
              setError('Liste alınamadı.')
            }
          }
          return
        }
        const data = await res.json()
        const list = (data.bookings ?? []).map((b: Record<string, unknown>) => {
          const extras = normalizeAdditionalTravelersFromStorage(
            b.additionalTravelers ?? b.additional_travelers
          )
          const mealPreference =
            normalizeMealPreferenceColumn(b.mealPreference ?? b.meal_preference) ?? undefined
          return {
          id: b.id,
          tourId: b.tourId,
          tourTitle: b.tourTitle,
          tourCoverImageUrl: b.tourCoverImageUrl ?? null,
          date: b.date,
          time: b.time,
          customer: b.customer ?? {},
          additionalTravelers: extras.length > 0 ? extras : undefined,
          counts: b.counts ?? { adult: 0, child: 0, infant: 0 },
          classId: b.classId,
          className: b.className,
          firstClassLocas: Array.isArray(b.firstClassLocas) ? b.firstClassLocas : undefined,
          firstClassLoca: typeof b.firstClassLoca === 'string' ? b.firstClassLoca : undefined,
          totalPrice: Number(b.totalPrice ?? 0),
          unitPrice: typeof b.unitPrice === 'number' ? b.unitPrice : undefined,
          currency: b.currency ?? 'TRY',
          status: b.status ?? 'pending',
          createdAt: b.createdAt ?? null,
          adminNote: b.adminNote ?? null,
          meetingPoint: b.meetingPoint,
          mealPreference,
          source: b.source,
          accessToken: typeof b.accessToken === 'string' ? b.accessToken : undefined,
          manualSource: b.manualSource ?? null,
          createdByAdmin: b.createdByAdmin ?? false,
          reference: b.reference ?? null,
          paymentStatus: typeof b.paymentStatus === 'string' ? b.paymentStatus : undefined,
          nestpayAuthCode: typeof b.nestpayAuthCode === 'string' ? b.nestpayAuthCode : undefined,
          nestpayHostRefNum: typeof b.nestpayHostRefNum === 'string' ? b.nestpayHostRefNum : undefined,
          nestpayTransId: typeof b.nestpayTransId === 'string' ? b.nestpayTransId : undefined,
          paidAt: typeof b.paidAt === 'string' ? b.paidAt : undefined,
          paymentLastError: typeof b.paymentLastError === 'string' ? b.paymentLastError : undefined,
          paymentVerificationStatus:
            typeof b.paymentVerificationStatus === 'string' ? b.paymentVerificationStatus : undefined,
          refundStatus: typeof b.refundStatus === 'string' ? b.refundStatus : null,
          refundAmount: typeof b.refundAmount === 'number' ? b.refundAmount : null,
          refundedAt: typeof b.refundedAt === 'string' ? b.refundedAt : null,
          refundTransId: typeof b.refundTransId === 'string' ? b.refundTransId : null,
          refundError: typeof b.refundError === 'string' ? b.refundError : null,
          refundType: typeof b.refundType === 'string' ? b.refundType : null,
          refundReason: typeof b.refundReason === 'string' ? b.refundReason : null,
          refundedBy: typeof b.refundedBy === 'string' ? b.refundedBy : null,
          refundRequestedAt:
            typeof b.refundRequestedAt === 'string'
              ? b.refundRequestedAt
              : typeof b.refund_requested_at === 'string'
                ? b.refund_requested_at
                : null,
        }
        })
        setBookings(startAfter ? (prev) => [...prev, ...list] : list)
        setNextStartAfter(data.nextStartAfter ?? null)
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError'
        setError(isAbort ? 'Bağlantı zaman aşımı. Sunucu yanıt vermiyor; .env ayarlarını kontrol edin.' : 'Bağlantı hatası.')
      } finally {
        setLoading(false)
      }
    },
    [
      isAdmin,
      adminEmailHeader,
      signOutAll,
      router,
      statusFilter,
      dateFrom,
      dateTo,
      classFilter,
      tourIdFilter,
      sourceFilter,
    ]
  )

  const fetchStats = useCallback(async () => {
    if (!isAdmin) return
    setStatsLoading(true)
    try {
      const res = await fetchWithTimeout(
        '/api/admin/bookings/stats',
        adminFetchInit({}, { adminEmail: adminEmailHeader || null })
      )
      if (res.ok) {
        const data = await res.json()
        setStats({
          totalBookings: data.totalBookings ?? 0,
          todayBookings: data.todayBookings ?? 0,
          totalRevenue: data.totalRevenue ?? 0,
          todayOccupancy: data.todayOccupancy ?? 0,
          currency: data.currency ?? 'TRY',
          onlineBookings: data.onlineBookings,
          manualBookings: data.manualBookings,
        })
      }
    } catch {
      // ignore (stats are non-critical)
    } finally {
      setStatsLoading(false)
    }
  }, [isAdmin, adminEmailHeader])

  const fetchTours = useCallback(async () => {
    if (!isAdmin) return
    try {
      const res = await fetchWithTimeout(
        '/api/admin/tours',
        adminFetchInit({}, { adminEmail: adminEmailHeader || null })
      )
      if (res.ok) {
        const data = await res.json()
        setTours(data.tours ?? [])
      }
    } catch {
      // ignore (tours dropdown can be empty)
    }
  }, [isAdmin, adminEmailHeader])

  const fetchOccupancy = useCallback(async () => {
    if (!occupancyTourId) {
      setOccupancyDays([])
      setOccupancyError(null)
      return
    }
    if (!isAdmin) return
    setOccupancyLoading(true)
    setOccupancyError(null)
    try {
      const params = new URLSearchParams()
      params.set('tourId', occupancyTourId)
      params.set('classId', occupancyClassFilter)
      params.set('month', occupancyMonth)
      const res = await fetchWithTimeout(
        `/api/admin/occupancy?${params}`,
        adminFetchInit({}, { adminEmail: adminEmailHeader || null })
      )
      const text = await res.text()
      let data: { days?: DayOccupancyData[]; message?: string; error?: string; detail?: string } = {}
      try {
        data = text ? JSON.parse(text) : {}
      } catch {
        data = {}
      }
      if (res.ok) {
        const daysList = data.days ?? []
        setOccupancyDays(daysList)
        setOccupancyError(data.message ?? null)
      } else {
        setOccupancyDays([])
        const errMsg = data.error ?? 'Doluluk verisi alınamadı.'
        const detail = data.detail ? ` — ${data.detail}` : ''
        const statusInfo = res.status !== 200 ? ` [${res.status}]` : ''
        setOccupancyError(errMsg + detail + statusInfo)
      }
    } catch (err) {
      setOccupancyDays([])
      const msg = err instanceof Error ? err.message : 'Bağlantı hatası.'
      setOccupancyError(msg === 'The operation was aborted.' ? 'İstek zaman aşımına uğradı.' : `Bağlantı hatası: ${msg}`)
    } finally {
      setOccupancyLoading(false)
    }
  }, [isAdmin, adminEmailHeader, occupancyTourId, occupancyClassFilter, occupancyMonth])

  useEffect(() => {
    if (isAdmin) {
      fetchBookings()
      fetchStats()
      fetchTours()
    }
  }, [isAdmin, fetchBookings, fetchStats, fetchTours])

  useEffect(() => {
    if (isAdmin && occupancyTourId) fetchOccupancy()
    else setOccupancyDays([])
  }, [isAdmin, occupancyTourId, occupancyClassFilter, occupancyMonth, fetchOccupancy])

  function handleManualSuccess() {
    fetchBookings()
    fetchStats()
  }

  const handleSort = (key: SortKey) => {
    setSortKey(key)
    setSortDir((d) => (sortKey === key && d === 'desc' ? 'asc' : 'desc'))
  }

  const handleExportPdf = async () => {
    if (filteredBookings.length === 0 || !isAdmin) return
    setPdfExporting(true)
    try {
      const dateLabel = [dateFrom, dateTo].filter(Boolean).join(' – ') || ''
      const tourLabel = tourIdFilter ? tours.find((t) => t.id === tourIdFilter)?.title ?? '' : ''
      await exportToPdf(filteredBookings, dateLabel, classFilter, tourLabel, adminEmailHeader || undefined)
    } catch (e) {
      console.error('PDF export error:', e)
      setError('PDF oluşturulurken hata oluştu.')
    } finally {
      setPdfExporting(false)
    }
  }

  const handleExportCsv = () => {
    if (filteredBookings.length === 0) return
    setCsvExporting(true)
    try {
      exportToCsv(filteredBookings)
    } finally {
      setCsvExporting(false)
    }
  }

  const handleStatusChange = async (bookingId: string, newStatus: BookingStatus) => {
    if (!isAdmin) return
    setUpdatingId(bookingId)
    setError(null)
    try {
      const res = await fetch(
        '/api/admin/bookings',
        adminFetchInit(
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bookingId, status: newStatus }),
          },
          { adminEmail: adminEmailHeader || null }
        )
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Durum güncellenemedi.')
        return
      }

      const refundPatch: Partial<AdminBookingRow> = {}
      if (data.refundAttempted) {
        refundPatch.refundStatus = data.refundStatus ?? null
        refundPatch.refundTransId = data.refundTransId ?? null
        refundPatch.refundError = data.refundErrMsg ?? null
        refundPatch.refundType = data.refundType ?? null
        if (data.refundOk) {
          refundPatch.refundedAt = new Date().toISOString()
        }
      }

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, status: newStatus, ...refundPatch } : b
        )
      )
      if (detailBooking?.id === bookingId) {
        setDetailBooking((prev) =>
          prev ? { ...prev, status: newStatus, ...refundPatch } : null
        )
      }
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleRefund = async (bookingId: string, amount: number, reason: string) => {
    try {
      const res = await fetch(
        '/api/payment/refund',
        adminFetchInit(
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bookingId, amount, reason }),
          },
          { adminEmail: adminEmailHeader || null }
        )
      )
      const data = await res.json().catch(() => ({}))
      if (data.refundStatus) {
        const refundPatch: Partial<AdminBookingRow> = {
          refundStatus: data.refundStatus,
          refundTransId: data.transId ?? null,
          refundError: data.errMsg ?? null,
          refundType: data.refundType ?? null,
          refundedAt: data.ok ? new Date().toISOString() : undefined,
        }
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, ...refundPatch } : b))
        )
        if (detailBooking?.id === bookingId) {
          setDetailBooking((prev) => (prev ? { ...prev, ...refundPatch } : null))
        }
      }
      return {
        ok: data.ok ?? false,
        errMsg: data.errMsg ?? null,
        refundStatus: data.refundStatus ?? null,
      }
    } catch {
      return { ok: false, errMsg: 'Bağlantı hatası.' }
    }
  }

  const handleSendPaymentLink = async (bookingId: string) => {
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/send-payment-link`,
        adminFetchInit(
          { method: 'POST' },
          { adminEmail: adminEmailHeader || null }
        )
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        return { ok: false, error: data.error || 'Ödeme linki gönderilemedi.' }
      }
      return { ok: true, url: data.url as string | undefined }
    } catch {
      return { ok: false, error: 'Bağlantı hatası.' }
    }
  }

  const handleApproveRefundRequest = useCallback(
    async (booking: AdminBookingRow) => {
      if (!isAdmin) return
      setUpdatingId(booking.id)
      setError(null)
      try {
        const amount =
          booking.refundAmount != null && booking.refundAmount > 0
            ? booking.refundAmount
            : booking.totalPrice
        const res = await fetch(
          '/api/payment/refund',
          adminFetchInit(
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                bookingId: booking.id,
                amount,
                reason: booking.refundReason ?? '',
              }),
            },
            { adminEmail: adminEmailHeader || null }
          )
        )
        const data = await res.json().catch(() => ({}))
        if (!res.ok || data.ok === false) {
          setError(data.errMsg || data.error || 'İade onaylanamadı.')
          if (data.refundStatus) {
            setBookings((prev) =>
              prev.map((b) =>
                b.id === booking.id
                  ? {
                      ...b,
                      refundStatus: data.refundStatus,
                      refundError: data.errMsg ?? null,
                    }
                  : b
              )
            )
          }
          return
        }
        const newStatus: BookingStatus = data.bookingStatus === 'cancelled' ? 'cancelled' : booking.status
        setBookings((prev) =>
          prev.map((b) =>
            b.id === booking.id
              ? {
                  ...b,
                  status: newStatus,
                  refundStatus: data.refundStatus ?? 'refunded',
                  refundTransId: data.transId ?? null,
                  refundType: data.refundType ?? null,
                  refundError: null,
                  refundedAt: new Date().toISOString(),
                }
              : b
          )
        )
      } catch {
        setError('Bağlantı hatası.')
      } finally {
        setUpdatingId(null)
      }
    },
    [isAdmin, adminEmailHeader]
  )

  const handleRejectRefundRequest = useCallback(
    async (booking: AdminBookingRow, reason: string) => {
      if (!isAdmin) return
      setUpdatingId(booking.id)
      setError(null)
      try {
        const res = await fetch(
          '/api/payment/refund-request/reject',
          adminFetchInit(
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ bookingId: booking.id, reason }),
            },
            { adminEmail: adminEmailHeader || null }
          )
        )
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setError(data.error || 'Talep reddedilemedi.')
          return
        }
        setBookings((prev) =>
          prev.map((b) =>
            b.id === booking.id
              ? {
                  ...b,
                  refundStatus: 'request_rejected',
                  refundError: reason || 'Talep reddedildi.',
                  refundedAt: new Date().toISOString(),
                }
              : b
          )
        )
      } catch {
        setError('Bağlantı hatası.')
      } finally {
        setUpdatingId(null)
      }
    },
    [isAdmin, adminEmailHeader]
  )

  const handleAdminNoteSave = async (bookingId: string, adminNote: string) => {
    if (!isAdmin) return
    try {
      const res = await fetch(
        '/api/admin/bookings',
        adminFetchInit(
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bookingId, adminNote }),
          },
          { adminEmail: adminEmailHeader || null }
        )
      )
      if (!res.ok) throw new Error('Not kaydedilemedi')
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, adminNote } : b))
      )
      if (detailBooking?.id === bookingId) {
        setDetailBooking((prev) => (prev ? { ...prev, adminNote } : null))
      }
    } catch {
      setError('Not kaydedilemedi.')
    }
  }

  const handleDayClick = (day: DayOccupancyData) => {
    setSelectedDay(day)
    setDayDrawerOpen(true)
  }

  const handleLogout = async () => {
    setError(null)
    await signOutAll()
    router.replace('/login')
  }

  if (authInitializing) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-md text-zinc-500">
          Rezervasyonları görüntülemek için yönetici hesabıyla giriş yapın.
        </p>
        <Link
          href="/login"
          className="rounded-lg bg-primary px-6 py-3 font-bold text-white hover:bg-primary-dark"
        >
          Giriş sayfasına git
        </Link>
      </div>
    )
  }

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {/* Yalnızca admin panelinde görünür (vergi levhasındaki ticaret unvanı). */}
            <h1 className="text-[22px] sm:text-2xl">Rezervasyonlar ve kapasite</h1>
            <p className="mt-1 text-sm text-[#646b75]">PS Tour Turizm Seyahat Limited Şirketi</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setPaymentLinkOpen(true)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white px-4 text-[15px] font-semibold text-[#131719] hover:bg-zinc-50 sm:w-auto"
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden />
              Ödeme linki
            </button>
            <button
              type="button"
              onClick={() => setManualDrawerOpen(true)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-[15px] font-semibold text-white hover:bg-primary-dark sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden />
              Manuel rezervasyon
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
            {error}
          </div>
        )}

        {stats && !statsLoading && (
          <div className="mb-4 sm:mb-6">
            <BookingsSummaryCards stats={stats} />
          </div>
        )}

        <PendingRefundRequestsCard
          bookings={bookings}
          onApprove={handleApproveRefundRequest}
          onReject={handleRejectRefundRequest}
          onOpenDetail={setDetailBooking}
          busyId={updatingId}
        />

        <div className="mb-4 sm:mb-6">
          <BookingsFilterBar
            dateFrom={dateFrom}
            dateTo={dateTo}
            tourId={tourIdFilter}
            classFilter={classFilter}
            statusFilter={statusFilter}
            sourceFilter={sourceFilter}
            searchQuery={searchQuery}
            uniqueClassNames={uniqueClassNames}
            tours={tours}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
            onTourIdChange={setTourIdFilter}
            onClassFilterChange={setClassFilter}
            onStatusFilterChange={setStatusFilter}
            onSourceFilterChange={setSourceFilter}
            onSearchQueryChange={setSearchQuery}
            onExportPdf={handleExportPdf}
            onExportCsv={handleExportCsv}
            pdfExporting={pdfExporting}
            csvExporting={csvExporting}
            exportDisabled={filteredBookings.length === 0}
            onLogout={handleLogout}
          />
        </div>

        <div className="mb-6 sm:mb-8">
          <OccupancyCalendar
            days={occupancyDays}
            month={occupancyMonth}
            tourId={occupancyTourId}
            classFilter={occupancyClassFilter}
            tours={tours}
            loading={occupancyLoading}
            occupancyError={occupancyError}
            onTourIdChange={setOccupancyTourId}
            onClassFilterChange={setOccupancyClassFilter}
            onMonthChange={setOccupancyMonth}
            onDayClick={handleDayClick}
          />
        </div>

        <div className="mb-6">
          <h2 className="mb-3 text-[15px] font-semibold text-[#16191d]">Rezervasyon listesi</h2>
          {loading && bookings.length === 0 ? (
            <div className="border-y border-[#e9ebee] p-12 text-center text-sm text-[#646b75]">
              Yükleniyor…
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="border-y border-[#e9ebee] p-12 text-center text-sm text-[#646b75]">
              Kayıt yok.
            </div>
          ) : (
            <>
              <BookingsTable
                bookings={paginatedBookings}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                onDetail={setDetailBooking}
                onStatusChange={handleStatusChange}
                onCopyLink={() => {}}
                updatingId={updatingId}
                getManageUrl={getManageUrl}
                getVoucherPdfUrl={getVoucherPdfUrl}
              />
              <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-xl border border-[#f1f5f9] bg-white px-3 py-3 sm:flex-row sm:flex-wrap sm:gap-2">
                <span className="text-xs font-semibold text-zinc-500 sm:text-sm">
                  {filteredBookings.length} kayıt · Sayfa {currentPage} / {totalPages}
                </span>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="min-h-[40px] min-w-[40px] rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-bold text-[#131719] hover:bg-zinc-50 disabled:opacity-50 disabled:hover:bg-white"
                  >
                    Önceki
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className={`min-h-[40px] min-w-[40px] rounded-lg px-3 py-2 text-sm font-bold ${
                        p === currentPage
                          ? 'bg-primary text-white'
                          : 'border border-zinc-200 bg-white text-[#131719] hover:bg-zinc-50'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="min-h-[40px] min-w-[40px] rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-bold text-[#131719] hover:bg-zinc-50 disabled:opacity-50 disabled:hover:bg-white"
                  >
                    Sonraki
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <DayOccupancyDrawer
        open={dayDrawerOpen}
        onClose={() => setDayDrawerOpen(false)}
        day={selectedDay}
        tourTitle={selectedTourTitle}
        bookingsForDay={bookingsForSelectedDay}
      />

      <BookingDetailModal
        open={!!detailBooking}
        onClose={() => setDetailBooking(null)}
        booking={detailBooking}
        getManageUrl={getManageUrl}
        getVoucherPdfUrl={getVoucherPdfUrl}
        onStatusChange={handleStatusChange}
        onAdminNoteSave={handleAdminNoteSave}
        onRefund={handleRefund}
        onSendPaymentLink={handleSendPaymentLink}
        adminEmail={adminEmailHeader || undefined}
        updating={updatingId !== null}
      />

      <PaymentLinkDrawer
        open={paymentLinkOpen}
        onClose={() => setPaymentLinkOpen(false)}
        onCreated={handleManualSuccess}
        tours={tours}
        adminEmail={adminEmailHeader || undefined}
      />

      <ManualBookingDrawer
        open={manualDrawerOpen}
        onClose={() => setManualDrawerOpen(false)}
        onSuccess={handleManualSuccess}
        tours={tours}
        authToken=""
        adminEmail={adminEmailHeader || undefined}
      />
    </div>
  )
}
