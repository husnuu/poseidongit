'use client'

import type { BookingStatus, TourOption } from '@/types/adminBookings'
import { MANUAL_SOURCE_LABELS } from '@/types/adminBookings'

const SOURCE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Tümü' },
  { value: 'web', label: MANUAL_SOURCE_LABELS.web },
  { value: 'manual', label: MANUAL_SOURCE_LABELS.manual },
  { value: 'physical', label: MANUAL_SOURCE_LABELS.physical },
  { value: 'phone', label: MANUAL_SOURCE_LABELS.phone },
  { value: 'whatsapp', label: MANUAL_SOURCE_LABELS.whatsapp },
  { value: 'agency', label: MANUAL_SOURCE_LABELS.agency },
]

interface BookingsFilterBarProps {
  dateFrom: string
  dateTo: string
  tourId: string
  classFilter: string
  statusFilter: BookingStatus | ''
  sourceFilter: string
  searchQuery: string
  uniqueClassNames: string[]
  tours: TourOption[]
  onDateFromChange: (v: string) => void
  onDateToChange: (v: string) => void
  onTourIdChange: (v: string) => void
  onClassFilterChange: (v: string) => void
  onStatusFilterChange: (v: BookingStatus | '') => void
  onSourceFilterChange: (v: string) => void
  onSearchQueryChange: (v: string) => void
  onExportPdf: () => void
  onExportCsv: () => void
  pdfExporting: boolean
  csvExporting: boolean
  exportDisabled: boolean
  onLogout: () => void
}

const STATUS_OPTIONS: { value: BookingStatus | ''; label: string }[] = [
  { value: '', label: 'Tümü' },
  { value: 'pending', label: 'Beklemede' },
  { value: 'paid', label: 'Ödendi' },
  { value: 'failed', label: 'Ödeme başarısız' },
  { value: 'cancelled', label: 'İptal' },
]

const INPUT_CLASS =
  'w-full rounded-md border border-[#d4d8dd] bg-white px-3 py-2.5 text-sm text-[#16191d] placeholder:text-[#9aa1a9] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15'
const LABEL_CLASS = 'text-[13px] font-medium text-[#3b4149]'

export default function BookingsFilterBar({
  dateFrom,
  dateTo,
  tourId,
  classFilter,
  statusFilter,
  sourceFilter,
  searchQuery,
  uniqueClassNames,
  tours,
  onDateFromChange,
  onDateToChange,
  onTourIdChange,
  onClassFilterChange,
  onStatusFilterChange,
  onSourceFilterChange,
  onSearchQueryChange,
  onExportPdf,
  onExportCsv,
  pdfExporting,
  csvExporting,
  exportDisabled,
  onLogout,
}: BookingsFilterBarProps) {
  return (
    <div className="border-b border-[#e9ebee] pb-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="w-full sm:w-auto sm:min-w-0">
          <label className={`sr-only sm:not-sr-only sm:mb-1 sm:block ${LABEL_CLASS}`}>Arama</label>
          <input
            type="search"
            placeholder="Müşteri, telefon, tur adı..."
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            className={`${INPUT_CLASS} sm:min-w-[200px]`}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <label className={LABEL_CLASS}>Tarih</label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => onDateFromChange(e.target.value)}
                className={`min-w-0 flex-1 sm:flex-none ${INPUT_CLASS} sm:w-[165px]`}
              />
              <span className="text-zinc-400">–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => onDateToChange(e.target.value)}
                className={`min-w-0 flex-1 sm:flex-none ${INPUT_CLASS} sm:w-[165px]`}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <label className={LABEL_CLASS}>Tur</label>
            <select
              value={tourId}
              onChange={(e) => onTourIdChange(e.target.value)}
              className={`${INPUT_CLASS} sm:min-w-[140px]`}
            >
              <option value="">Tümü</option>
              {tours.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <label className={LABEL_CLASS}>Sınıf</label>
            <select
              value={classFilter}
              onChange={(e) => onClassFilterChange(e.target.value)}
              className={`${INPUT_CLASS} sm:min-w-[100px]`}
            >
              <option value="">Tümü</option>
              {uniqueClassNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <label className={LABEL_CLASS}>Durum</label>
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as BookingStatus | '')}
              className={`${INPUT_CLASS} sm:min-w-[100px]`}
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value || 'all'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <label className={LABEL_CLASS}>Kaynak</label>
            <select
              value={sourceFilter}
              onChange={(e) => onSourceFilterChange(e.target.value)}
              className={`${INPUT_CLASS} sm:min-w-[110px]`}
            >
              {SOURCE_OPTIONS.map((o) => (
                <option key={o.value || 'all'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#e9ebee] pt-3 sm:ml-auto sm:border-0 sm:pt-0">
          <button
            type="button"
            onClick={onExportPdf}
            disabled={exportDisabled || pdfExporting}
            className="h-10 rounded-md border border-[#d4d8dd] bg-white px-3.5 text-sm font-medium text-[#16191d] hover:bg-[#f6f7f9] disabled:opacity-50"
          >
            {pdfExporting ? 'PDF hazırlanıyor…' : 'PDF indir'}
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            disabled={exportDisabled || csvExporting}
            className="h-10 rounded-md border border-[#d4d8dd] bg-white px-3.5 text-sm font-medium text-[#16191d] hover:bg-[#f6f7f9] disabled:opacity-50"
          >
            {csvExporting ? 'CSV hazırlanıyor…' : 'CSV indir'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="h-10 rounded-md px-3 text-sm font-medium text-[#646b75] hover:bg-[#f3f4f6] hover:text-[#16191d]"
          >
            Çıkış
          </button>
        </div>
      </div>
    </div>
  )
}
