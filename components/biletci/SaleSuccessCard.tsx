'use client'

import { Check, FileText } from 'lucide-react'
import type { SaleResult } from '@/components/biletci/TicketSaleForm'
import { Alert, formatDateLong, formatTL, mealShort, ui } from '@/components/staff/staffUi'

/** Bilet kesildikten sonra: kod, QR, e-posta durumu ve ödeme özeti. */
export default function SaleSuccessCard({ sale, onNew, onSales }: { sale: SaleResult; onNew: () => void; onSales: () => void }) {
  const qrSrc = sale.accessToken
    ? `/api/qr?bookingId=${encodeURIComponent(sale.bookingId)}&token=${encodeURIComponent(sale.accessToken)}`
    : null
  const pdfHref = sale.accessToken
    ? `/api/voucher/access?bookingId=${encodeURIComponent(sale.bookingId)}&token=${encodeURIComponent(sale.accessToken)}`
    : null

  const row = (k: string, v: React.ReactNode, cls = '') => (
    <div className={`flex justify-between gap-6 py-2 ${cls}`}>
      <dt className="text-[#646b75]">{k}</dt>
      <dd className="text-right font-medium tabular-nums">{v}</dd>
    </div>
  )

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check className="h-[18px] w-[18px]" strokeWidth={2.5} />
        </span>
        <div>
          <h1 className={ui.h1}>Bilet kesildi</h1>
          <p className="mt-0.5 text-sm text-[#646b75]">
            Rezervasyon kodu <span className="font-mono font-semibold text-[#16191d]">{sale.reference}</span>
          </p>
        </div>
      </div>

      <div className="mt-6">
        {sale.emailSent ? (
          <Alert tone="info">Bilet {sale.email} adresine gönderildi.</Alert>
        ) : (
          <Alert tone="warn">E-posta gönderilemedi. QR kodu müşteriye gösterin ya da PDF bileti paylaşın.</Alert>
        )}
      </div>

      <div className="mt-6 grid gap-8 sm:grid-cols-[1fr_auto]">
        <dl className="divide-y divide-[#e9ebee] border-y border-[#e9ebee] text-sm">
          {row('Müşteri', sale.customerName)}
          {row('Tur', <span className="block max-w-[280px] truncate">{sale.tourTitle}</span>)}
          {row('Tarih', `${formatDateLong(sale.date)}${sale.className ? `, ${sale.className}` : ''}`)}
          {row('Kişi', sale.pax)}
          {sale.meals.length > 0 && row('Menü', sale.meals.map((m) => `${mealShort(m.label)} ${m.count}`).join(', '))}
          {row('Toplam', formatTL(sale.totalPrice), 'text-[15px]')}
          {sale.cash > 0 && row('Nakit', formatTL(sale.cash))}
          {sale.card > 0 && row('Kart', formatTL(sale.card))}
          {sale.balance > 0 ? (
            <div className="flex justify-between gap-6 py-2 font-medium text-amber-700">
              <dt>Binişte alınacak</dt>
              <dd className="tabular-nums">{formatTL(sale.balance)}</dd>
            </div>
          ) : (
            <div className="py-2 font-medium text-emerald-700">Tamamı ödendi</div>
          )}
        </dl>
        {qrSrc && (
          <div className="flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrSrc} alt="Bilet QR kodu" width={168} height={168} className="h-[168px] w-[168px] rounded-md border border-[#e3e6ea] p-2" />
            <p className="text-xs text-[#8a919a]">Binişte okutulur</p>
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <button type="button" onClick={onNew} className={ui.btnPrimary}>
          Yeni bilet
        </button>
        {pdfHref && (
          <a href={pdfHref} target="_blank" rel="noopener noreferrer" className={ui.btnSecondary}>
            <FileText className="h-4 w-4" /> PDF bilet
          </a>
        )}
        <button type="button" onClick={onSales} className={ui.btnSecondary}>
          Satışlarım
        </button>
      </div>
    </div>
  )
}
