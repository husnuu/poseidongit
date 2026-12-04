'use client'

import { useState } from 'react'
import { AlertTriangle, CalendarX, CheckCircle2, Loader2, RotateCcw, UserCheck, XCircle } from 'lucide-react'
import type { StaffBookingView } from '@/lib/staff/bookingMoney'
import { Alert, MealText, formatDateLong, formatTL, formatTime, ui } from '@/components/staff/staffUi'

export type CheckFlags = { cancelled: boolean; wrongDate: boolean; alreadyBoarded: boolean; fullyPaid: boolean }

export function flagsFor(b: StaffBookingView, today: string): CheckFlags {
  return {
    cancelled: ['cancelled', 'failed', 'refunded'].includes(b.status),
    wrongDate: b.date !== today,
    alreadyBoarded: !!b.checkedInAt,
    fullyPaid: b.money.balance <= 0 && b.status !== 'pending',
  }
}

type Verdict = { tone: 'good' | 'warn' | 'bad' | 'info'; title: string; detail: string; icon: React.ReactNode }

function verdictOf(b: StaffBookingView, flags: CheckFlags, justBoarded: boolean): Verdict {
  if (flags.cancelled) return { tone: 'bad', title: 'İptal edilmiş bilet', detail: 'Bu yolcu bindirilemez.', icon: <XCircle className="h-6 w-6" /> }
  const unpaid = b.money.balance > 0 || b.status === 'pending'
  if (unpaid) {
    const amount = b.money.balance > 0 ? b.money.balance : b.money.total
    return {
      tone: 'bad',
      title: `Ödeme eksik · ${formatTL(amount)}`,
      detail: b.status === 'pending' && b.money.paidTotal === 0 ? 'Bu rezervasyonun ödemesi alınmamış.' : 'Kalan tutar binişte tahsil edilmeli.',
      icon: <AlertTriangle className="h-6 w-6" />,
    }
  }
  if (justBoarded && b.checkedInAt) {
    const collected = b.money.collectedCash + b.money.collectedCard
    return {
      tone: 'good',
      title: 'Geçerli bilet, bindirildi',
      detail: collected > 0 ? `Binişte ${formatTL(collected)} tahsil edildi.` : 'Ödeme tamam.',
      icon: <CheckCircle2 className="h-6 w-6" />,
    }
  }
  if (flags.wrongDate) {
    return {
      tone: 'warn',
      title: 'Bilet başka güne ait',
      detail: `Bilet tarihi: ${formatDateLong(b.date)}`,
      icon: <CalendarX className="h-6 w-6" />,
    }
  }
  if (flags.alreadyBoarded) {
    return {
      tone: 'info',
      title: 'Daha önce okutuldu',
      detail: `${formatTime(b.checkedInAt)}${b.checkedInBy ? ` · ${b.checkedInBy}` : ''}`,
      icon: <UserCheck className="h-6 w-6" />,
    }
  }
  return { tone: 'good', title: 'Ödeme tamam', detail: 'Bindirmek için onaylayın.', icon: <CheckCircle2 className="h-6 w-6" /> }
}

const TONE_CLS: Record<Verdict['tone'], string> = {
  good: 'bg-emerald-600',
  warn: 'bg-amber-600',
  bad: 'bg-rose-600',
  info: 'bg-[#475467]',
}

/**
 * Okutulan / listeden seçilen bilet: büyük renkli sonuç başlığı, kişi sayısı, menü,
 * ödeme dökümü ve işlemler (tahsil et + bindir, bindir, geri al).
 */
export default function BookingCheckCard({
  booking,
  today,
  justBoarded = false,
  onAction,
  onClose,
  closeLabel = 'Sıradaki yolcu',
}: {
  booking: StaffBookingView
  today: string
  justBoarded?: boolean
  onAction: (body: Record<string, unknown>) => Promise<string | null>
  onClose: () => void
  closeLabel?: string
}) {
  const flags = flagsFor(booking, today)
  const v = verdictOf(booking, flags, justBoarded)
  const m = booking.money
  const due = m.balance > 0 ? m.balance : booking.status === 'pending' ? m.total : 0
  const [amount, setAmount] = useState(due > 0 ? String(due) : '')
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const run = async (key: string, body: Record<string, unknown>) => {
    setBusy(key)
    setErr(null)
    const e = await onAction({ bookingId: booking.id, ...body })
    if (e) setErr(e)
    setBusy(null)
  }

  const amountNum = Number(amount.replace(',', '.'))
  const canCollect = !flags.cancelled && due > 0

  const row = (k: string, v: React.ReactNode, cls = '') => (
    <div className={`flex justify-between gap-6 py-2 ${cls}`}>
      <dt className="shrink-0 text-[#646b75]">{k}</dt>
      <dd className="min-w-0 text-right font-medium">{v}</dd>
    </div>
  )

  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-[0_24px_48px_-12px_rgba(16,24,40,0.35)]">
      <div className={`flex items-center gap-3 px-5 py-4 text-white ${TONE_CLS[v.tone]}`}>
        <span className="shrink-0">{v.icon}</span>
        <div className="min-w-0">
          <p className="text-lg font-semibold leading-snug">{v.title}</p>
          <p className="text-sm text-white/85">{v.detail}</p>
        </div>
      </div>

      <div className="px-5 pb-5 pt-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{booking.customerName}</p>
            <p className="text-sm text-[#646b75]">
              <span className="font-mono">{booking.reference}</span>
              {booking.phone && (
                <>
                  {' · '}
                  <a href={`tel:${booking.phone.replace(/\s/g, '')}`} className="text-primary hover:underline">
                    {booking.phone}
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[32px] font-semibold leading-none tabular-nums">{booking.pax}</p>
            <p className="mt-1 text-xs text-[#646b75]">kişi</p>
          </div>
        </div>

        <dl className="mt-4 divide-y divide-[#e9ebee] border-y border-[#e9ebee] text-sm">
          {row('Tur', <span className="block truncate">{`${booking.time ? `${booking.time} · ` : ''}${booking.tourTitle}`}</span>)}
          {row(
            'Tarih',
            `${formatDateLong(booking.date)}${booking.className ? `, ${booking.className}` : ''}${
              booking.firstClassLocas.length ? `, loca ${booking.firstClassLocas.join(', ')}` : ''
            }`
          )}
          {row(
            'Kişiler',
            `${booking.counts.adult} yetişkin${booking.counts.child ? `, ${booking.counts.child} çocuk` : ''}${
              booking.counts.infant ? `, ${booking.counts.infant} bebek` : ''
            }`
          )}
          {booking.meals.length > 0 && row('Menü', <MealText meals={booking.meals} className="justify-end font-normal text-[#646b75]" />)}
          {row('Satış', m.sellerName)}
        </dl>

        <dl className="divide-y divide-[#e9ebee] border-b border-[#e9ebee] text-sm tabular-nums">
          {row('Toplam', formatTL(m.total))}
          {m.paidOnline > 0 && row('Online ödenen', formatTL(m.paidOnline))}
          {m.paidCash > 0 && row('Nakit (satışta)', formatTL(m.paidCash))}
          {m.paidCard > 0 && row('Kart (satışta)', formatTL(m.paidCard))}
          {m.paidOther > 0 && row('Ödenen', formatTL(m.paidOther))}
          {m.collectedCash + m.collectedCard > 0 && row('Binişte tahsil', formatTL(m.collectedCash + m.collectedCard))}
          <div className={`flex justify-between gap-6 py-2 font-semibold ${due > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
            <dt>{due > 0 ? 'Kalan' : 'Ödeme'}</dt>
            <dd>{due > 0 ? formatTL(due) : 'Tamam'}</dd>
          </div>
        </dl>

        {booking.note && (
          <div className="mt-4">
            <Alert tone="warn">Not: {booking.note}</Alert>
          </div>
        )}

        {canCollect && (
          <div className="mt-4">
            <label className={ui.label} htmlFor={`collect-${booking.id}`}>
              Kalanı tahsil et ve bindir
            </label>
            <div className="relative">
              <input
                id={`collect-${booking.id}`}
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${ui.input} pr-8 text-[17px] font-semibold tabular-nums`}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8a919a]">₺</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!!busy || !(amountNum > 0)}
                onClick={() => run('cash', { action: 'collect', method: 'cash', amount: amountNum })}
                className={ui.btnPrimary}
              >
                {busy === 'cash' && <Loader2 className="h-4 w-4 animate-spin" />} Nakit alındı
              </button>
              <button
                type="button"
                disabled={!!busy || !(amountNum > 0)}
                onClick={() => run('card', { action: 'collect', method: 'card', amount: amountNum })}
                className={ui.btnPrimary}
              >
                {busy === 'card' && <Loader2 className="h-4 w-4 animate-spin" />} Kartla alındı
              </button>
            </div>
          </div>
        )}

        {err && (
          <div className="mt-4">
            <Alert>{err}</Alert>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#e9ebee] bg-[#fafbfc] px-5 py-3.5">
        {!flags.cancelled && !booking.checkedInAt && (
          <button
            type="button"
            disabled={!!busy}
            onClick={() => run('board', { action: 'board' })}
            className={due > 0 || flags.wrongDate ? ui.btnSecondary : `${ui.btnPrimary} flex-1`}
          >
            {busy === 'board' && <Loader2 className="h-4 w-4 animate-spin" />}
            {due > 0 ? 'Ödemeden bindir' : flags.wrongDate ? 'Yine de bindir' : 'Bindir'}
          </button>
        )}
        {booking.checkedInAt && (
          <button type="button" disabled={!!busy} onClick={() => run('undo', { action: 'undo' })} className={ui.btnGhost}>
            {busy === 'undo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Bindirmeyi geri al
          </button>
        )}
        <button type="button" onClick={onClose} className={`${booking.checkedInAt || flags.cancelled ? ui.btnPrimary : ui.btnSecondary} ml-auto`}>
          {closeLabel}
        </button>
      </div>
    </div>
  )
}
