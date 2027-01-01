'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { TourOption } from '@/types/adminBookings'
import type { PaymentLinkQuote } from '@/lib/paymentLinks/quote'
import FirstClassSeatSelector from '@/components/booking/FirstClassSeatSelector'
import { adminFetchInit } from '@/lib/adminRequestInit'
import {
  depositFromRule,
  depositRuleLabel,
  resolveCollectAmount,
  type CollectMode,
} from '@/lib/paymentLinks/shared'
import PaymentLinkShare, { type PaymentLinkShareData } from '@/components/admin/bookings/PaymentLinkShare'

const SOURCE_OPTIONS: { value: string; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'phone', label: 'Telefon' },
  { value: 'office', label: 'Ofis' },
  { value: 'physical', label: 'Fiziksel satış' },
  { value: 'agency', label: 'Acente' },
  { value: 'other', label: 'Diğer' },
]

const LOCALE_OPTIONS: { value: string; label: string }[] = [
  { value: 'tr', label: 'Türkçe' },
  { value: 'en', label: 'İngilizce' },
  { value: 'de', label: 'Almanca' },
  { value: 'ru', label: 'Rusça' },
]

type Created = {
  bookingId: string
  share: PaymentLinkShareData
  summary: {
    customerName: string
    tourTitle: string
    date: string
    time: string | null
    className: string
    counts: { adult: number; child: number; infant: number }
    firstClassLocas?: string[]
  }
}

type ClassAvailability = { capacity: number; booked: number; remaining: number }

const inp =
  'w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-base text-[#131719] placeholder:text-zinc-400 focus:border-primary focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400'
const lbl = 'mb-1.5 block text-sm font-semibold text-zinc-600'
const sectionTitle = 'text-[15px] font-bold text-[#131719]'
const section = 'border-t border-[#eef1f5] pt-5'

const money = (n: number) => `${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ₺`

function parseAmount(raw: string): number {
  const n = Number(String(raw).replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

function todayLocal(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function longDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long', timeZone: 'UTC' })
}

function capacityKey(classId: string): string {
  const k = classId.toLowerCase()
  if (k.startsWith('prem')) return 'premium'
  if (k.startsWith('first')) return 'first'
  return 'eco'
}

function guestsText(c: { adult: number; child: number; infant: number }): string {
  return [c.adult > 0 && `${c.adult} yetişkin`, c.child > 0 && `${c.child} çocuk`, c.infant > 0 && `${c.infant} bebek`]
    .filter(Boolean)
    .join(', ')
}

interface PaymentLinkDrawerProps {
  open: boolean
  onClose: () => void
  /** Link oluşunca liste yenilensin diye çağrılır. */
  onCreated: () => void
  tours: TourOption[]
  adminEmail?: string
}

/**
 * Yönetici tur, tarih, sınıf, kişi sayısı ve müşteri adını girer; ödeme bekleyen bir
 * rezervasyon açılır ve müşteriye gönderilecek ödeme linki hazırlanır.
 */
export default function PaymentLinkDrawer({ open, onClose, onCreated, tours, adminEmail }: PaymentLinkDrawerProps) {
  const [tourId, setTourId] = useState('')
  const [date, setDate] = useState('')
  const [classId, setClassId] = useState('')
  const [boatKey, setBoatKey] = useState('')
  const [adult, setAdult] = useState(1)
  const [child, setChild] = useState(0)
  const [infant, setInfant] = useState(0)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [locale, setLocale] = useState('tr')
  const [manualSource, setManualSource] = useState('whatsapp')
  const [note, setNote] = useState('')
  /** null → liste fiyatı kullanılır. */
  const [totalOverride, setTotalOverride] = useState<string | null>(null)
  /** null → turda kapora kuralı varsa kapora, yoksa tamamı. */
  const [collectChoice, setCollectChoice] = useState<CollectMode | null>(null)
  const [customAmount, setCustomAmount] = useState('')
  const [locas, setLocas] = useState<string[]>([])
  const [mealCounts, setMealCounts] = useState<Record<string, number>>({})

  const [quote, setQuote] = useState<PaymentLinkQuote | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [availability, setAvailability] = useState<{ classes: Record<string, ClassAvailability>; reservedLocas: string[] } | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null)
  const [created, setCreated] = useState<Created | null>(null)
  const quoteSeq = useRef(0)

  const totalPax = adult + child + infant

  const resetForm = useCallback(() => {
    setTourId('')
    setDate('')
    setClassId('')
    setBoatKey('')
    setAdult(1)
    setChild(0)
    setInfant(0)
    setFirstName('')
    setLastName('')
    setPhone('')
    setEmail('')
    setLocale('tr')
    setManualSource('whatsapp')
    setNote('')
    setTotalOverride(null)
    setCollectChoice(null)
    setCustomAmount('')
    setLocas([])
    setMealCounts({})
    setQuote(null)
    setQuoteError(null)
    setAvailability(null)
    setError(null)
    setConfirmMessage(null)
    setCreated(null)
  }, [])

  const selectTour = (id: string) => {
    setTourId(id)
    setClassId('')
    setBoatKey('')
    setLocas([])
    setMealCounts({})
    setTotalOverride(null)
    setCollectChoice(null)
    setCustomAmount('')
    setQuote(null)
    setError(null)
    setConfirmMessage(null)
  }

  // Tur seçenekleri + liste fiyatı (tur, tarih, sınıf ya da kişi sayısı değiştikçe).
  useEffect(() => {
    if (!open || !tourId) {
      setQuote(null)
      setQuoteLoading(false)
      return
    }
    const seq = ++quoteSeq.current
    setQuoteLoading(true)
    setQuoteError(null)
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          '/api/admin/payment-links/quote',
          adminFetchInit(
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ tourId, date, classId, boatKey, counts: { adult, child, infant } }),
            },
            { adminEmail: adminEmail ?? null }
          )
        )
        const data = await res.json().catch(() => ({}))
        if (seq !== quoteSeq.current) return
        if (res.ok && data.quote) setQuote(data.quote as PaymentLinkQuote)
        else setQuoteError(data.error || 'Tur bilgisi yüklenemedi.')
      } catch {
        if (seq === quoteSeq.current) setQuoteError('Bağlantı hatası; tur bilgisi yüklenemedi.')
      } finally {
        if (seq === quoteSeq.current) setQuoteLoading(false)
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [open, tourId, date, classId, boatKey, adult, child, infant, adminEmail])

  // Kontenjan ve dolu localar (özel turda kontenjan yok).
  useEffect(() => {
    if (!open || !tourId || !date) {
      setAvailability(null)
      return
    }
    let cancelled = false
    fetch(`/api/availability?tourId=${encodeURIComponent(tourId)}&date=${date}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return
        setAvailability(
          data?.classes
            ? {
                classes: data.classes as Record<string, ClassAvailability>,
                reservedLocas: Array.isArray(data.firstClassLocasReserved) ? data.firstClassLocasReserved : [],
              }
            : null
        )
      })
      .catch(() => {
        if (!cancelled) setAvailability(null)
      })
    return () => {
      cancelled = true
    }
  }, [open, tourId, date])

  // Tek sınıflı turda seçim yapılacak bir şey yok.
  useEffect(() => {
    if (quote?.kind === 'classes' && quote.classes.length === 1 && !classId) setClassId(quote.classes[0].key)
  }, [quote, classId])

  const isPrivate = quote?.kind === 'private'
  const isFirstClass = !!quote?.firstClass
  const requiredLocas = isFirstClass ? Math.ceil(totalPax / 2) : 0

  // Kişi sayısı düşünce ya da sınıf değişince fazla loca seçimi kalmasın.
  useEffect(() => {
    setLocas((prev) => (prev.length > requiredLocas ? prev.slice(0, requiredLocas) : prev))
  }, [requiredLocas])

  const listTotal = quote?.listTotal ?? 0
  const total = totalOverride !== null ? parseAmount(totalOverride) : listTotal
  const totalValid = Number.isFinite(total) && total > 0
  const depositRule = quote?.depositRule ?? null
  const depositAmount = totalValid ? depositFromRule(total, depositRule) : null
  const collectMode: CollectMode = collectChoice ?? (depositRule ? 'deposit' : 'full')
  const collect = totalValid
    ? resolveCollectAmount(total, collectMode, parseAmount(customAmount), depositRule)
    : ({ ok: false, error: 'Toplam tutar girin.' } as const)
  const amountDue = collect.ok ? collect.amount : null
  const remainingAfter = amountDue != null && totalValid ? Math.max(0, Math.round((total - amountDue) * 100) / 100) : 0

  // Kapasitesi 0 dönen sınıf: kontenjan tanımlı değil ya da o gün satışa kapalı — satır gösterilmez,
  // gerekiyorsa uyarıyı sunucu verir.
  const rawAvailability =
    !isPrivate && quote?.resolvedClass && availability ? availability.classes[capacityKey(quote.resolvedClass.id)] ?? null : null
  const classAvailability = rawAvailability && rawAvailability.capacity > 0 ? rawAvailability : null
  const overCapacity = !!classAvailability && !isFirstClass && totalPax > classAvailability.remaining

  const mealOptions = quote?.mealOptions ?? []
  const mealTotal = mealOptions.reduce((sum, o) => sum + (mealCounts[o.key] ?? 0), 0)

  const validate = (): string | null => {
    if (!tourId) return 'Tur seçin.'
    if (!date) return 'Tarih seçin.'
    if (!quote) return 'Tur bilgisi yükleniyor; birkaç saniye sonra tekrar deneyin.'
    if (quote.kind === 'classes' && !classId) return 'Bilet sınıfını seçin.'
    if (totalPax < 1) return 'En az 1 kişi girin.'
    if (isFirstClass && locas.length !== requiredLocas) return `First Class için ${requiredLocas} loca seçin (${totalPax} kişi).`
    if (mealTotal > 0 && mealTotal !== totalPax && mealTotal !== adult + child) {
      return `Yemek adetlerinin toplamı kişi sayısına (${totalPax}) eşit olmalı; şu an ${mealTotal}. Bilmiyorsanız boş bırakın.`
    }
    if (!firstName.trim() || !lastName.trim()) return 'Müşterinin adını ve soyadını girin.'
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'E-posta adresi geçersiz.'
    if (!totalValid) return 'Toplam tutarı girin.'
    if (!collect.ok) return collect.error
    return null
  }

  const submit = async (force: boolean) => {
    const problem = validate()
    if (problem) {
      setError(problem)
      setConfirmMessage(null)
      return
    }
    setSubmitting(true)
    setError(null)
    setConfirmMessage(null)
    try {
      const res = await fetch(
        '/api/admin/payment-links',
        adminFetchInit(
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tourId,
              date,
              ...(classId && { classId }),
              ...(boatKey && { boatKey }),
              counts: { adult, child, infant },
              customer: {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                ...(phone.trim() && { phone: phone.trim() }),
                ...(email.trim() && { email: email.trim() }),
              },
              ...(totalOverride !== null && { totalPrice: total }),
              collect: { mode: collectMode, ...(collectMode === 'custom' && { amount: parseAmount(customAmount) }) },
              locale,
              manualSource,
              ...(note.trim() && { note: note.trim() }),
              ...(isFirstClass && { firstClassLocas: locas }),
              ...(mealTotal > 0 && { mealCounts }),
              ...(force && { force: true }),
            }),
          },
          { adminEmail: adminEmail ?? null }
        )
      )
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.share) {
        setCreated({ bookingId: data.bookingId, share: data.share, summary: data.summary })
        onCreated()
      } else if (data.error === 'needs_confirmation') {
        setConfirmMessage(data.message || 'Kontenjan uyarısı.')
      } else {
        setError(data.error || 'Ödeme linki oluşturulamadı.')
      }
    } catch {
      setError('Bağlantı hatası. Tekrar deneyin.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const close = () => {
    onClose()
    if (created) resetForm()
  }

  const numberField = (label: string, value: number, set: (n: number) => void) => (
    <div>
      <label className={lbl}>{label}</label>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => set(Math.max(0, parseInt(e.target.value, 10) || 0))}
        className={inp}
      />
    </div>
  )

  const collectOption = (mode: CollectMode, title: string, amountText: string) => {
    const active = collectMode === mode
    return (
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => setCollectChoice(mode)}
        className={`flex-1 px-3 py-2.5 text-left transition-colors ${
          active ? 'bg-[#131719] text-white' : 'bg-white text-[#131719] hover:bg-zinc-50'
        }`}
      >
        <span className="block text-sm font-semibold">{title}</span>
        <span className={`block text-[13px] ${active ? 'text-white/75' : 'text-zinc-500'}`}>{amountText}</span>
      </button>
    )
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-[#131719]/45 backdrop-blur-[2px]" aria-hidden onClick={close} />
      <div
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-xl flex-col border-l border-[#f1f5f9] bg-white shadow-[0_20px_60px_rgba(19,23,25,0.18)]"
        role="dialog"
        aria-modal
        aria-label="Ödeme linki oluştur"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#eef1f5] px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-[#131719]">{created ? 'Ödeme linki hazır' : 'Ödeme linki oluştur'}</h3>
            <p className="mt-0.5 text-sm text-zinc-500">
              {created
                ? 'Linki müşteriye gönderin; ödeme yapılınca rezervasyon kendiliğinden onaylanır.'
                : 'Rezervasyon bilgilerini girin, oluşan linki müşteriye gönderin.'}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-[#131719]"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {created ? (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <dl className="divide-y divide-[#eef1f5] border-y border-[#eef1f5]">
                {(
                  [
                    ['Müşteri', created.summary.customerName],
                    ['Tur', created.summary.tourTitle],
                    ['Tarih', [longDate(created.summary.date), created.summary.time].filter(Boolean).join(' · ')],
                    [
                      'Sınıf',
                      [created.summary.className, created.summary.firstClassLocas?.join(', ')].filter(Boolean).join(' · '),
                    ],
                    ['Kişi sayısı', guestsText(created.summary.counts)],
                    ['Toplam tutar', money(created.share.totalPrice)],
                    ['Linkten ödenecek', money(created.share.amountDue)],
                    ...(created.share.remaining > 0 ? [['Kalan (kapıda nakit)', money(created.share.remaining)]] : []),
                  ] as Array<[string, string]>
                ).map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
                    <dt className="shrink-0 text-sm text-zinc-500">{label}</dt>
                    <dd className="m-0 text-right text-sm font-semibold text-[#131719]">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5">
                <PaymentLinkShare bookingId={created.bookingId} share={created.share} adminEmail={adminEmail} />
              </div>

              <p className="mt-5 border-t border-[#eef1f5] pt-4 text-sm leading-relaxed text-zinc-500">
                Kayıt, rezervasyon listesinde “Beklemede” olarak durur ve ödeme yapılana kadar yer ayırmaz. Müşteri
                ödediğinde durum “Ödendi” olur, bilet müşteriye gider ve size bildirim e-postası gelir. Linki iptal etmek
                için kaydın durumunu “İptal” yapın.
              </p>
            </div>
            <div className="flex gap-2 border-t border-[#eef1f5] p-4">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 rounded-lg border border-zinc-200 bg-white py-2.5 font-semibold text-[#131719] hover:bg-zinc-50"
              >
                Yeni link oluştur
              </button>
              <button
                type="button"
                onClick={close}
                className="flex-1 rounded-lg bg-primary py-2.5 font-semibold text-white hover:bg-primary-dark"
              >
                Kapat
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <div className="space-y-4">
                <div>
                  <label className={lbl} htmlFor="pl-tour">
                    Tur
                  </label>
                  <select id="pl-tour" value={tourId} onChange={(e) => selectTour(e.target.value)} className={inp}>
                    <option value="">Seçin</option>
                    {tours.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={lbl} htmlFor="pl-date">
                      Tarih
                    </label>
                    <input
                      id="pl-date"
                      type="date"
                      min={todayLocal()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={inp}
                    />
                  </div>
                  {quote?.kind === 'classes' && (
                    <div>
                      <label className={lbl} htmlFor="pl-class">
                        Sınıf
                      </label>
                      <select
                        id="pl-class"
                        value={classId}
                        onChange={(e) => {
                          setClassId(e.target.value)
                          setLocas([])
                        }}
                        className={inp}
                      >
                        <option value="">Seçin</option>
                        {quote.classes.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {isPrivate && quote && quote.boats.length > 0 && (
                    <div>
                      <label className={lbl} htmlFor="pl-boat">
                        Tekne
                      </label>
                      <select id="pl-boat" value={boatKey} onChange={(e) => setBoatKey(e.target.value)} className={inp}>
                        <option value="">Belirtilmedi (grup fiyatı)</option>
                        {quote.boats.map((b) => (
                          <option key={b.key} value={b.key}>
                            {b.name} · {money(b.price)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                {quoteError && (
                  <p role="alert" className="text-sm font-semibold text-rose-700">
                    {quoteError}
                  </p>
                )}
                {quote?.boatError && quote.boatError !== 'unknown' && (
                  <p className="text-sm font-semibold text-amber-700">
                    {quote.boatError === 'capacity'
                      ? 'Seçilen tekne bu kişi sayısını almıyor.'
                      : 'Seçilen tekne bu tarihte kapalı görünüyor.'}
                  </p>
                )}
              </div>

              <div className={section}>
                <h4 className={sectionTitle}>Kişi sayısı</h4>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {numberField('Yetişkin', adult, setAdult)}
                  {numberField('Çocuk', child, setChild)}
                  {numberField('Bebek', infant, setInfant)}
                </div>
                {classAvailability && !isFirstClass && (
                  <p className={`mt-2 text-sm ${overCapacity ? 'font-semibold text-amber-700' : 'text-zinc-500'}`}>
                    {quote?.resolvedClass?.name} için bu tarihte kalan yer: {classAvailability.remaining}
                    {overCapacity ? ` — ${totalPax} kişi sığmıyor.` : ''}
                  </p>
                )}
              </div>

              {isFirstClass && date && (
                <div className={section}>
                  <h4 className={sectionTitle}>Loca seçimi</h4>
                  <p className="mt-1 text-sm text-zinc-500">
                    {totalPax} kişi için {requiredLocas} loca seçin. Loca, ödeme yapılınca ayrılır.
                  </p>
                  <div className="mt-3">
                    <FirstClassSeatSelector
                      selectedLocaIds={locas}
                      reservedLocaIds={availability?.reservedLocas ?? []}
                      requiredCount={requiredLocas}
                      onToggle={(locaId) => {
                        const id = locaId.trim().toUpperCase()
                        setLocas((prev) =>
                          prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < requiredLocas ? [...prev, id] : prev
                        )
                      }}
                      onReplace={(removeId, addId) =>
                        setLocas((prev) => [
                          ...prev.filter((x) => x !== removeId.trim().toUpperCase()),
                          addId.trim().toUpperCase(),
                        ])
                      }
                    />
                  </div>
                </div>
              )}

              {mealOptions.length > 0 && (
                <div className={section}>
                  <h4 className={sectionTitle}>Yemek tercihi</h4>
                  <p className="mt-1 text-sm text-zinc-500">İsteğe bağlı. Biliyorsanız kişi sayısı kadar dağıtın.</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {mealOptions.map((o) => (
                      <div key={o.key}>
                        <label className={lbl}>{o.label}</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={mealCounts[o.key] ?? 0}
                          onChange={(e) => {
                            const n = Math.max(0, parseInt(e.target.value, 10) || 0)
                            setMealCounts((prev) => ({ ...prev, [o.key]: n }))
                          }}
                          className={inp}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className={section}>
                <h4 className={sectionTitle}>Müşteri</h4>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={lbl} htmlFor="pl-first">
                      Ad
                    </label>
                    <input id="pl-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inp} autoComplete="off" />
                  </div>
                  <div>
                    <label className={lbl} htmlFor="pl-last">
                      Soyad
                    </label>
                    <input id="pl-last" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inp} autoComplete="off" />
                  </div>
                  <div>
                    <label className={lbl} htmlFor="pl-phone">
                      Telefon <span className="font-normal text-zinc-400">(WhatsApp için)</span>
                    </label>
                    <input
                      id="pl-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={inp}
                      placeholder="05xx xxx xx xx"
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <label className={lbl} htmlFor="pl-email">
                      E-posta <span className="font-normal text-zinc-400">(bilet için)</span>
                    </label>
                    <input
                      id="pl-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inp}
                      placeholder="İsteğe bağlı"
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <label className={lbl} htmlFor="pl-locale">
                      Müşterinin dili
                    </label>
                    <select id="pl-locale" value={locale} onChange={(e) => setLocale(e.target.value)} className={inp}>
                      {LOCALE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={lbl} htmlFor="pl-source">
                      Kaynak
                    </label>
                    <select id="pl-source" value={manualSource} onChange={(e) => setManualSource(e.target.value)} className={inp}>
                      {SOURCE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className={section}>
                <h4 className={sectionTitle}>Tutar</h4>
                {quote && quote.lines.length > 0 && listTotal > 0 ? (
                  <table className="mt-3 w-full text-sm">
                    <tbody>
                      {quote.lines.map((line) => (
                        <tr key={line.label} className="border-b border-[#eef1f5]">
                          <td className="py-2 text-zinc-600">{line.label}</td>
                          <td className="py-2 text-right tabular-nums text-zinc-500">
                            {line.count} × {money(line.unitPrice)}
                          </td>
                          <td className="w-28 py-2 text-right font-semibold tabular-nums text-[#131719]">{money(line.subtotal)}</td>
                        </tr>
                      ))}
                      <tr>
                        <td className="py-2 font-semibold text-[#131719]" colSpan={2}>
                          Liste fiyatı
                        </td>
                        <td className="py-2 text-right font-bold tabular-nums text-[#131719]">{money(listTotal)}</td>
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-2 text-sm text-zinc-500">
                    {quoteLoading
                      ? 'Fiyat hesaplanıyor…'
                      : !tourId || !date || (quote?.kind === 'classes' && !classId)
                        ? 'Tur, tarih ve sınıf seçilince liste fiyatı burada görünür.'
                        : 'Bu seçim için liste fiyatı bulunamadı; toplam tutarı elle girin.'}
                  </p>
                )}

                <div className="mt-4">
                  <label className={lbl} htmlFor="pl-total">
                    Toplam tutar (₺)
                  </label>
                  <input
                    id="pl-total"
                    inputMode="decimal"
                    value={totalOverride !== null ? totalOverride : listTotal > 0 ? String(listTotal) : ''}
                    onChange={(e) => setTotalOverride(e.target.value)}
                    className={inp}
                    placeholder="Liste fiyatı"
                  />
                  {totalOverride !== null && listTotal > 0 && (
                    <p className="mt-1.5 text-sm text-zinc-500">
                      Liste fiyatı {money(listTotal)}.{' '}
                      <button type="button" onClick={() => setTotalOverride(null)} className="font-semibold text-primary hover:underline">
                        Liste fiyatına dön
                      </button>
                    </p>
                  )}
                </div>

                <div className="mt-4">
                  <p className={lbl}>Linkten alınacak tutar</p>
                  <div
                    role="radiogroup"
                    aria-label="Linkten alınacak tutar"
                    className="flex divide-x divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200"
                  >
                    {depositRule &&
                      collectOption(
                        'deposit',
                        `Kapora (${depositRuleLabel(depositRule)})`,
                        depositAmount != null ? money(depositAmount) : '—'
                      )}
                    {collectOption('full', 'Tamamı', totalValid ? money(total) : '—')}
                    {collectOption('custom', 'Başka tutar', 'Elle girin')}
                  </div>
                  {collectMode === 'custom' && (
                    <input
                      inputMode="decimal"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className={`${inp} mt-3`}
                      placeholder="Şimdi alınacak tutar (₺)"
                      aria-label="Şimdi alınacak tutar"
                    />
                  )}
                  {amountDue != null && (
                    <p className="mt-2 text-sm text-zinc-600">
                      Müşteri linkten <strong className="text-[#131719]">{money(amountDue)}</strong> öder
                      {remainingAfter > 0 ? `; kalan ${money(remainingAfter)} tur günü kapıda nakit alınır.` : '.'}
                    </p>
                  )}
                </div>
              </div>

              <div className={section}>
                <label className={lbl} htmlFor="pl-note">
                  Not <span className="font-normal text-zinc-400">(yalnızca panelde görünür)</span>
                </label>
                <textarea id="pl-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inp} />
              </div>
            </div>

            <div className="border-t border-[#eef1f5] p-4">
              {error && (
                <p role="alert" className="mb-3 text-sm font-semibold text-rose-700">
                  {error}
                </p>
              )}
              {confirmMessage && (
                <div role="alert" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                  {confirmMessage}{' '}
                  <button
                    type="button"
                    onClick={() => submit(true)}
                    disabled={submitting}
                    className="font-semibold underline underline-offset-2 hover:text-amber-950"
                  >
                    Yine de oluştur
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => submit(false)}
                disabled={submitting}
                className="w-full rounded-lg bg-primary py-3 font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
              >
                {submitting ? 'Oluşturuluyor…' : amountDue != null ? `Ödeme linki oluştur · ${money(amountDue)}` : 'Ödeme linki oluştur'}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}
