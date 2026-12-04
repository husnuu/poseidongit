'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, Loader2 } from 'lucide-react'
import AdminBookingMonthCalendar from '@/components/admin/bookings/AdminBookingMonthCalendar'
import FirstClassSeatSelector from '@/components/booking/FirstClassSeatSelector'
import { adminFetchInit } from '@/lib/adminRequestInit'
import type { TourOption } from '@/types/adminBookings'
import { Alert, Section, Segmented, Stepper, formatDateLong, formatTL, mealShort, ui } from '@/components/staff/staffUi'
import { getBookingWizardUi } from '@/lib/i18n/bookingWizardUi'

/** Yaş aralıkları web rezervasyonuyla aynı kaynaktan. */
const AGE = getBookingWizardUi('tr')

type TourClass = { id: string; label: string }
type MealMenu = { enabled: boolean; sectionTitle?: string; options: { key: string; label: string }[] }
type PayStatus = 'full' | 'deposit'
type PayMethod = 'cash' | 'card' | 'split'

export type SaleResult = {
  bookingId: string
  reference: string
  accessToken: string | null
  emailSent: boolean
  totalPrice: number
  paid: number
  cash: number
  card: number
  balance: number
  customerName: string
  email: string
  tourTitle: string
  date: string
  className: string
  pax: number
  meals: { key: string; label: string; count: number }[]
}

function istanbulDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000)
  return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
}

function parseMoney(s: string): number {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0
}

function normClassKey(id: string): string {
  const k = id.toLowerCase()
  if (k.startsWith('prem')) return 'premium'
  if (k.startsWith('first')) return 'first'
  return 'eco'
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function TicketSaleForm({
  tours,
  authToken,
  agentEmail,
  onSold,
  onUnauthorized,
}: {
  tours: TourOption[]
  authToken: string
  agentEmail: string
  onSold: (r: SaleResult) => void
  onUnauthorized: () => void
}) {
  const auth = useMemo(() => ({ bearerToken: authToken, adminEmail: agentEmail || null }), [authToken, agentEmail])
  const today = istanbulDate(0)
  const tomorrow = istanbulDate(1)

  const [tourId, setTourId] = useState('')
  const [tourTitle, setTourTitle] = useState('')
  const [classes, setClasses] = useState<TourClass[]>([])
  const [classId, setClassId] = useState('')
  const [mealMenu, setMealMenu] = useState<MealMenu | null>(null)
  const [tourLoading, setTourLoading] = useState(false)
  const [date, setDate] = useState(today)
  const [showCalendar, setShowCalendar] = useState(false)

  const [adult, setAdult] = useState(1)
  const [child, setChild] = useState(0)
  const [infant, setInfant] = useState(0)
  const [meals, setMeals] = useState<Record<string, number>>({})
  const [locas, setLocas] = useState<string[]>([])
  const [reservedLocas, setReservedLocas] = useState<string[]>([])
  const [capacity, setCapacity] = useState<{ capacity: number; booked: number; remaining: number } | null>(null)
  const [forceCreate, setForceCreate] = useState(false)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')

  const [totalStr, setTotalStr] = useState('')
  const [totalEdited, setTotalEdited] = useState(false)
  const [quote, setQuote] = useState<number | null>(null)
  const [payStatus, setPayStatus] = useState<PayStatus>('full')
  const [payMethod, setPayMethod] = useState<PayMethod>('cash')
  const [cashStr, setCashStr] = useState('')
  const [cardStr, setCardStr] = useState('')
  const [depositStr, setDepositStr] = useState('')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [triedSubmit, setTriedSubmit] = useState(false)

  const pax = adult + child + infant
  const mealEligible = adult + child
  const className = classes.find((c) => c.id === classId)?.label ?? classId
  const isFirst = !!classId && (classId.toLowerCase().startsWith('first') || className.toLowerCase().includes('first'))
  const requiredLocas = isFirst ? Math.ceil(pax / 2) : 0
  const mealActive = !!mealMenu?.enabled && mealMenu.options.length > 0
  const mealTotal = mealActive ? mealMenu!.options.reduce((s, o) => s + (meals[o.key] ?? 0), 0) : 0

  // Tur seçilince sınıflar + menü
  useEffect(() => {
    if (!tourId) {
      setClasses([])
      setClassId('')
      setMealMenu(null)
      setTourTitle('')
      return
    }
    let cancelled = false
    setTourLoading(true)
    fetch(`/api/admin/tour-classes?tourId=${encodeURIComponent(tourId)}`, adminFetchInit({}, auth))
      .then(async (res) => {
        if (res.status === 401) {
          onUnauthorized()
          return
        }
        const data = await res.json().catch(() => ({}))
        if (cancelled) return
        const cls: TourClass[] = Array.isArray(data.classes) && data.classes.length ? data.classes : [{ id: 'eco', label: 'Standart' }]
        setClasses(cls)
        setClassId(cls[0]?.id ?? 'eco')
        setTourTitle(data.tourTitle || tours.find((t) => t.id === tourId)?.title || '')
        setMealMenu(data.mealMenu?.enabled ? data.mealMenu : null)
        setMeals({})
      })
      .catch(() => {
        if (!cancelled) setError('Tur bilgisi yüklenemedi.')
      })
      .finally(() => {
        if (!cancelled) setTourLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tourId, auth, tours, onUnauthorized])

  // Tek menü seçeneği varsa herkes için otomatik
  useEffect(() => {
    if (mealActive && mealMenu!.options.length === 1) setMeals({ [mealMenu!.options[0].key]: mealEligible })
  }, [mealActive, mealMenu, mealEligible])

  // Kontenjan + dolu localar
  useEffect(() => {
    if (!tourId || !date) {
      setCapacity(null)
      setReservedLocas([])
      return
    }
    let cancelled = false
    fetch(`/api/availability?tourId=${encodeURIComponent(tourId)}&date=${date}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        const cls = data.classes?.[normClassKey(classId)] ?? data.classes?.[classId] ?? data.classes?.eco
        setCapacity(cls ? { capacity: cls.capacity ?? 0, booked: cls.booked ?? 0, remaining: cls.remaining ?? 0 } : null)
        setReservedLocas(Array.isArray(data.firstClassLocasReserved) ? data.firstClassLocasReserved : [])
      })
      .catch(() => {
        if (!cancelled) setCapacity(null)
      })
    return () => {
      cancelled = true
    }
  }, [tourId, date, classId])

  useEffect(() => {
    setLocas([])
  }, [date, classId])

  // Sitedeki fiyattan öneri (biletçi değiştirmediyse otomatik yazılır)
  useEffect(() => {
    if (!tourId || !date || !classId || pax === 0) {
      setQuote(null)
      return
    }
    let cancelled = false
    const q = new URLSearchParams({ tourId, date, classId, adult: String(adult), child: String(child), infant: String(infant) })
    fetch(`/api/biletci/quote?${q}`, adminFetchInit({}, auth))
      .then((r) => r.json())
      .then((d: { totalPrice?: number }) => {
        if (cancelled) return
        const v = Number(d.totalPrice ?? 0)
        setQuote(v > 0 ? v : null)
      })
      .catch(() => {
        if (!cancelled) setQuote(null)
      })
    return () => {
      cancelled = true
    }
  }, [tourId, date, classId, adult, child, infant, pax, auth])

  useEffect(() => {
    if (!totalEdited) setTotalStr(quote != null ? String(quote) : '')
  }, [quote, totalEdited])

  const total = parseMoney(totalStr)
  const { cash, card } = useMemo(() => {
    if (payStatus === 'full') {
      if (payMethod === 'cash') return { cash: total, card: 0 }
      if (payMethod === 'card') return { cash: 0, card: total }
      return { cash: parseMoney(cashStr), card: parseMoney(cardStr) }
    }
    if (payMethod === 'cash') return { cash: parseMoney(depositStr), card: 0 }
    if (payMethod === 'card') return { cash: 0, card: parseMoney(depositStr) }
    return { cash: parseMoney(cashStr), card: parseMoney(cardStr) }
  }, [payStatus, payMethod, total, cashStr, cardStr, depositStr])
  const paid = Math.round((cash + card) * 100) / 100
  const balance = Math.max(0, Math.round((total - paid) * 100) / 100)

  const exceedsCapacity = capacity ? pax > capacity.remaining : false

  const problems = useMemo(() => {
    const p: string[] = []
    if (!tourId) p.push('Tur seçin')
    if (!date) p.push('Tarih seçin')
    if (pax < 1) p.push('En az 1 kişi')
    if (mealActive && mealTotal !== mealEligible) p.push(`Menü dağılımı ${mealTotal}/${mealEligible}`)
    if (isFirst && locas.length < requiredLocas) p.push(`${requiredLocas} loca seçin`)
    if (!firstName.trim() || !lastName.trim()) p.push('Ad soyad')
    if (phone.replace(/\D/g, '').length < 10) p.push('Telefon')
    if (!EMAIL_RE.test(email.trim())) p.push('E-posta')
    if (total <= 0) p.push('Toplam tutar')
    if (payStatus === 'full' && total > 0 && Math.abs(paid - total) > 0.009) p.push('Nakit + kart toplamı tutara eşit olmalı')
    if (payStatus === 'deposit' && (paid <= 0 || paid >= total)) p.push('Kapora tutarı toplamdan az olmalı')
    if (exceedsCapacity && !forceCreate) p.push('Kontenjan yetersiz')
    return p
  }, [tourId, date, pax, mealActive, mealTotal, mealEligible, isFirst, locas.length, requiredLocas, firstName, lastName, phone, email, total, payStatus, paid, exceedsCapacity, forceCreate])

  const resetForNext = useCallback(() => {
    setAdult(1)
    setChild(0)
    setInfant(0)
    setMeals({})
    setLocas([])
    setForceCreate(false)
    setFirstName('')
    setLastName('')
    setPhone('')
    setEmail('')
    setNote('')
    setTotalEdited(false)
    setPayStatus('full')
    setPayMethod('cash')
    setCashStr('')
    setCardStr('')
    setDepositStr('')
    setTriedSubmit(false)
    setError(null)
  }, [])

  const submit = async () => {
    setTriedSubmit(true)
    setError(null)
    if (problems.length > 0) return
    setSaving(true)
    try {
      const res = await fetch(
        '/api/admin/bookings/manual',
        adminFetchInit(
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tourId,
              tourTitle,
              date,
              classId,
              className,
              counts: { adult, child, infant },
              customer: { firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim(), email: email.trim() },
              unitPrice: pax > 0 ? Math.round((total / pax) * 100) / 100 : 0,
              totalPrice: total,
              currency: 'TRY',
              status: 'paid',
              manualSource: 'physical',
              adminNote: note.trim() || undefined,
              forceCreate: exceedsCapacity && forceCreate,
              ...(isFirst && locas.length > 0 && { firstClassLocas: locas }),
              ...(mealActive && {
                mealPreference: {
                  counts: Object.fromEntries(Object.entries(meals).filter(([, n]) => n > 0)),
                },
              }),
              payment: { cash, card },
            }),
          },
          auth
        )
      )
      if (res.status === 401) {
        onUnauthorized()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (data.error === 'capacity_exceeded') {
          setError(`${data.message ?? 'Kontenjan yetersiz.'} Yine de kesmek için “Kontenjanı aş” kutusunu işaretleyin.`)
        } else {
          setError(data.error || 'Bilet kesilemedi.')
        }
        return
      }
      onSold({
        bookingId: data.bookingId,
        reference: data.reference,
        accessToken: data.accessToken ?? null,
        emailSent: !!data.emailSent,
        totalPrice: total,
        paid,
        cash,
        card,
        balance,
        customerName: `${firstName.trim()} ${lastName.trim()}`,
        email: email.trim(),
        tourTitle,
        date,
        className,
        pax,
        meals: mealActive
          ? mealMenu!.options.filter((o) => (meals[o.key] ?? 0) > 0).map((o) => ({ key: o.key, label: o.label, count: meals[o.key] }))
          : [],
      })
      resetForNext()
    } catch {
      setError('Bağlantı hatası. İnterneti kontrol edip tekrar deneyin.')
    } finally {
      setSaving(false)
    }
  }

  const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
  const customDate = !!date && date !== today && date !== tomorrow
  const dateMode: 'today' | 'tomorrow' | 'other' = showCalendar || customDate ? 'other' : date === today ? 'today' : 'tomorrow'
  const mealLine = mealActive
    ? mealMenu!.options
        .filter((o) => (meals[o.key] ?? 0) > 0)
        .map((o) => `${mealShort(o.label)} ${meals[o.key]}`)
        .join(', ')
    : ''
  const mealDone = mealTotal === mealEligible

  const summaryRow = (k: string, v: React.ReactNode, cls = '') => (
    <div className={`flex justify-between gap-4 ${cls}`}>
      <dt className="text-[#646b75]">{k}</dt>
      <dd className="text-right font-medium tabular-nums">{v}</dd>
    </div>
  )

  const summary = (
    <div className="rounded-lg border border-[#e3e6ea] bg-[#fafbfc]">
      <div className="border-b border-[#e9ebee] px-5 py-4">
        <p className="text-[13px] text-[#646b75]">Özet</p>
        <p className="mt-1 text-[15px] font-semibold leading-snug">{tourTitle || 'Tur seçilmedi'}</p>
        <p className="mt-0.5 text-[13px] text-[#646b75]">
          {date ? formatDateLong(date) : '—'}
          {className ? ` · ${className}` : ''}
        </p>
      </div>
      <dl className="space-y-2 px-5 py-4 text-sm">
        {summaryRow(
          'Kişi',
          <>
            {adult} yetişkin{child ? `, ${child} çocuk` : ''}
            {infant ? `, ${infant} bebek` : ''}
          </>
        )}
        {mealLine && summaryRow('Menü', mealLine)}
        {locas.length > 0 && summaryRow('Loca', locas.join(', '))}
      </dl>
      <dl className="space-y-2 border-t border-[#e9ebee] px-5 py-4 text-sm">
        <div className="flex justify-between gap-4 text-[15px]">
          <dt className="font-medium">Toplam</dt>
          <dd className="font-semibold tabular-nums">{formatTL(total)}</dd>
        </div>
        {cash > 0 && summaryRow('Nakit', formatTL(cash))}
        {card > 0 && summaryRow('Kart', formatTL(card))}
        {total > 0 &&
          (balance > 0 ? (
            <div className="flex justify-between gap-4 font-medium text-amber-700">
              <dt>Binişte alınacak</dt>
              <dd className="tabular-nums">{formatTL(balance)}</dd>
            </div>
          ) : paid > 0 ? (
            <p className="font-medium text-emerald-700">Tamamı ödendi</p>
          ) : null)}
      </dl>
      <div className="border-t border-[#e9ebee] px-5 py-4">
        {triedSubmit && problems.length > 0 && <p className="mb-3 text-[13px] text-rose-600">Eksik: {problems.join(', ')}</p>}
        <button type="button" onClick={submit} disabled={saving} className={`${ui.btnPrimary} w-full`}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? 'Kesiliyor…' : 'Bileti kes ve gönder'}
        </button>
        <p className="mt-2.5 text-center text-xs text-[#8a919a]">Bilet QR kodlu olarak müşterinin e-postasına gider.</p>
      </div>
    </div>
  )

  const moneyInput = (id: string, value: string, onChange: (v: string) => void, large = false) => (
    <div className="relative">
      <input
        id={id}
        inputMode="decimal"
        className={`${ui.input} pr-8 tabular-nums ${large ? 'text-[17px] font-semibold' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8a919a]">₺</span>
    </div>
  )

  return (
    <div className="grid gap-8 pb-28 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12 lg:pb-0">
      <div className="min-w-0 space-y-6">
        {error && <Alert>{error}</Alert>}

        <Section first title="Tur ve tarih">
          <div className="space-y-4">
            <div>
              <label className={ui.label} htmlFor="sale-tour">Tur</label>
              <select id="sale-tour" value={tourId} onChange={(e) => setTourId(e.target.value)} className={ui.input}>
                <option value="">Tur seçin</option>
                {tours.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className={ui.label}>Tarih</p>
              <Segmented
                value={dateMode}
                onChange={(v) => {
                  if (v === 'today') {
                    setDate(today)
                    setShowCalendar(false)
                  } else if (v === 'tomorrow') {
                    setDate(tomorrow)
                    setShowCalendar(false)
                  } else {
                    setShowCalendar((open) => !open)
                  }
                }}
                options={[
                  { value: 'today', label: 'Bugün', sub: shortDay(today) },
                  { value: 'tomorrow', label: 'Yarın', sub: shortDay(tomorrow) },
                  {
                    value: 'other',
                    label: (
                      <>
                        <CalendarDays className="h-4 w-4" /> Başka gün
                      </>
                    ),
                    sub: customDate ? shortDay(date) : 'Takvimden seç',
                  },
                ]}
              />
              {showCalendar && (
                <div className="mt-3 max-w-md">
                  <AdminBookingMonthCalendar
                    value={date}
                    minDate={today}
                    onChange={(d) => {
                      setDate(d)
                      setShowCalendar(false)
                    }}
                  />
                </div>
              )}
            </div>
            {classes.length > 1 && (
              <div>
                <p className={ui.label}>Sınıf</p>
                <Segmented value={classId} onChange={setClassId} options={classes.map((c) => ({ value: c.id, label: c.label }))} />
              </div>
            )}
            {tourLoading && (
              <p className="flex items-center gap-2 text-sm text-[#646b75]">
                <Loader2 className="h-4 w-4 animate-spin" /> Tur bilgisi yükleniyor…
              </p>
            )}
          </div>
        </Section>

        <Section
          title="Kişiler"
          aside={capacity && <span className={exceedsCapacity ? 'font-medium text-rose-600' : ''}>{capacity.remaining} yer kaldı</span>}
        >
          <div className="-mt-1 divide-y divide-[#e9ebee]">
            <Stepper label="Yetişkin" hint={AGE.adultAge} value={adult} onChange={setAdult} min={0} max={60} />
            <Stepper label="Çocuk" hint={AGE.childAge} value={child} onChange={setChild} max={60} />
            <Stepper label="Bebek" hint={AGE.babyAge} value={infant} onChange={setInfant} max={20} />
          </div>
          {exceedsCapacity && (
            <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              <input type="checkbox" checked={forceCreate} onChange={(e) => setForceCreate(e.target.checked)} className="mt-0.5 h-4 w-4 accent-rose-600" />
              <span>
                Kontenjan yetersiz: {capacity?.remaining} yer kaldı, {pax} kişi seçildi. Yine de kesmek için işaretleyin.
              </span>
            </label>
          )}
          {isFirst && date && (
            <div className="mt-4">
              <p className={ui.label}>
                First Class loca seçimi <span className="font-normal text-[#646b75]">({locas.length}/{requiredLocas})</span>
              </p>
              <FirstClassSeatSelector
                selectedLocaIds={locas}
                reservedLocaIds={reservedLocas}
                requiredCount={requiredLocas}
                onToggle={(id) => {
                  const loca = id.trim().toUpperCase()
                  setLocas((prev) =>
                    prev.includes(loca) ? prev.filter((x) => x !== loca) : prev.length < requiredLocas ? [...prev, loca] : prev
                  )
                }}
                onReplace={(removeId, addId) =>
                  setLocas((prev) => [...prev.filter((x) => x !== removeId.trim().toUpperCase()), addId.trim().toUpperCase()])
                }
              />
            </div>
          )}
        </Section>

        {mealActive && (
          <Section
            title={mealMenu!.sectionTitle?.trim() || 'Menü'}
            aside={
              <span className={mealDone ? 'font-medium text-emerald-700' : triedSubmit ? 'font-medium text-rose-600' : ''}>
                {mealTotal}/{mealEligible} seçildi
              </span>
            }
          >
            <div className="-mt-1 divide-y divide-[#e9ebee]">
              {mealMenu!.options.map((o) => (
                <Stepper
                  key={o.key}
                  label={o.label.trim()}
                  value={meals[o.key] ?? 0}
                  onChange={(n) => setMeals((prev) => ({ ...prev, [o.key]: n }))}
                  max={mealEligible}
                />
              ))}
            </div>
            <p className={`mt-2 text-[13px] ${triedSubmit && !mealDone ? 'text-rose-600' : 'text-[#646b75]'}`}>
              Yetişkin ve çocuk sayısı kadar menü seçin{infant ? ', bebekler hariç' : ''}.
            </p>
          </Section>
        )}

        <Section title="Müşteri">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={ui.label} htmlFor="sale-first">Ad</label>
              <input id="sale-first" className={ui.input} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="off" />
            </div>
            <div>
              <label className={ui.label} htmlFor="sale-last">Soyad</label>
              <input id="sale-last" className={ui.input} value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="off" />
            </div>
            <div>
              <label className={ui.label} htmlFor="sale-phone">Telefon</label>
              <input
                id="sale-phone"
                type="tel"
                inputMode="tel"
                className={ui.input}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+90 5xx xxx xx xx"
                autoComplete="off"
              />
            </div>
            <div>
              <label className={ui.label} htmlFor="sale-email">
                E-posta <span className="font-normal text-[#8a919a]">· bilet bu adrese gider</span>
              </label>
              <input
                id="sale-email"
                type="email"
                inputMode="email"
                className={`${ui.input} ${triedSubmit && !EMAIL_RE.test(email.trim()) ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="musteri@ornek.com"
                autoComplete="off"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={ui.label} htmlFor="sale-note">
                Not <span className="font-normal text-[#8a919a]">· isteğe bağlı</span>
              </label>
              <input id="sale-note" className={ui.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Otel, transfer, özel istek" />
            </div>
          </div>
        </Section>

        <Section title="Ödeme">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={ui.label} htmlFor="sale-total">Toplam tutar</label>
                {moneyInput(
                  'sale-total',
                  totalStr,
                  (v) => {
                    setTotalStr(v)
                    setTotalEdited(true)
                  },
                  true
                )}
                {quote != null && !totalEdited && <p className="mt-1.5 text-[13px] text-[#646b75]">Site fiyatı. İndirim varsa değiştirin.</p>}
                {quote != null && totalEdited && Math.abs(quote - total) > 0.009 && (
                  <button type="button" onClick={() => setTotalEdited(false)} className="mt-1.5 text-[13px] font-medium text-primary hover:underline">
                    Site fiyatına dön ({formatTL(quote)})
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className={ui.label}>Ödeme durumu</p>
                <Segmented
                  value={payStatus}
                  onChange={setPayStatus}
                  options={[
                    { value: 'full', label: 'Tamamı ödendi' },
                    { value: 'deposit', label: 'Kapora alındı' },
                  ]}
                />
              </div>
              <div>
                <p className={ui.label}>Ödeme yöntemi</p>
                <Segmented
                  value={payMethod}
                  onChange={setPayMethod}
                  options={[
                    { value: 'cash', label: 'Nakit' },
                    { value: 'card', label: 'Kart' },
                    { value: 'split', label: 'Nakit + kart' },
                  ]}
                />
              </div>
            </div>

            {payMethod === 'split' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={ui.label} htmlFor="sale-cash">{payStatus === 'deposit' ? 'Kapora, nakit' : 'Nakit'}</label>
                  {moneyInput('sale-cash', cashStr, (v) => {
                    setCashStr(v)
                    if (payStatus === 'full') setCardStr(String(Math.max(0, Math.round((total - parseMoney(v)) * 100) / 100)))
                  })}
                </div>
                <div>
                  <label className={ui.label} htmlFor="sale-card">{payStatus === 'deposit' ? 'Kapora, kart' : 'Kart'}</label>
                  {moneyInput('sale-card', cardStr, setCardStr)}
                </div>
              </div>
            ) : payStatus === 'deposit' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={ui.label} htmlFor="sale-deposit">Alınan kapora ({payMethod === 'cash' ? 'nakit' : 'kart'})</label>
                  {moneyInput('sale-deposit', depositStr, setDepositStr, true)}
                </div>
              </div>
            ) : null}

            {payStatus === 'deposit' && (
              <div className="flex items-baseline justify-between border-t border-[#e9ebee] pt-3 text-sm">
                <span className="text-[#646b75]">Kalan, binişte alınacak</span>
                <span className="text-[17px] font-semibold tabular-nums text-amber-700">{formatTL(balance)}</span>
              </div>
            )}
          </div>
        </Section>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-20">{summary}</div>
      </aside>

      {/* Mobil: altta sabit toplam + buton */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e3e6ea] bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {triedSubmit && problems.length > 0 && <p className="mb-2 text-[13px] text-rose-600">Eksik: {problems.join(', ')}</p>}
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-[#646b75]">Toplam, {pax} kişi</p>
            <p className="text-lg font-semibold leading-tight tabular-nums">{formatTL(total)}</p>
            {balance > 0 && total > 0 && <p className="text-[13px] font-medium text-amber-700">Binişte {formatTL(balance)}</p>}
          </div>
          <button type="button" onClick={submit} disabled={saving} className={`${ui.btnPrimary} shrink-0`}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'Kesiliyor' : 'Bileti kes'}
          </button>
        </div>
      </div>
    </div>
  )
}
