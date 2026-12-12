/**
 * Saate göre tur durumu — istemcide her saniye, sunucuda yönetim ekranında çalışır.
 * GPS yok: her şey o günün planlanan programına ve İstanbul saatine (UTC+3, yaz saati yok) göre
 * hesaplanır. Telefonun saat dilimi sonucu değiştirmez.
 */
import type { DayOverride, DayProgram, EffectiveProgram, LunchWindow, PhaseKey, ProgramStop } from './types'

export const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000
/** Bir duraktan sonrakine varsayılan seyir süresi (durakta "kalkış" yazılmadıysa). */
export const DEFAULT_CRUISE_MIN = 15
/** Kalkıştan bu kadar dakika önce "biniş" içeriği başlar. */
export const BOARDING_WINDOW_MIN = 60
/** Varıştan bu kadar dakika önce "dönüş" içeriği başlar (son yüzme molası bitmeden de). */
export const RETURN_WINDOW_MIN = 45

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/

export function isHhmm(v: unknown): v is string {
  return typeof v === 'string' && HHMM.test(v)
}

/** "11:00" → 660 */
export function toMin(hhmm: string): number {
  const m = HHMM.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}

/** 660 → "11:00" (gün içinde döner). */
export function fromMin(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function shiftHhmm(hhmm: string | null | undefined, delta: number): string | null {
  if (!hhmm || !isHhmm(hhmm)) return hhmm ?? null
  return fromMin(toMin(hhmm) + delta)
}

/** İstanbul takvim günü (YYYY-MM-DD). */
export function istanbulDay(nowMs: number = Date.now()): string {
  return new Date(nowMs + ISTANBUL_OFFSET_MS).toISOString().slice(0, 10)
}

/** İstanbul saatiyle gün içindeki dakika (saniye kesirli). */
export function istanbulMinutes(nowMs: number): number {
  const d = new Date(nowMs + ISTANBUL_OFFSET_MS)
  return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60
}

export function istanbulClock(nowMs: number): string {
  const d = new Date(nowMs + ISTANBUL_OFFSET_MS)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** Standart program + o günün müdahalesi → geçerli program (gecikme tüm saatlere uygulanır). */
export function effectiveProgram(standard: DayProgram, override: DayOverride | null, day: string): EffectiveProgram {
  const base = override?.stops && override.stops.length >= 2 ? override.stops : standard.stops
  const delay = override?.delayMin ?? 0
  const lunchSrc: LunchWindow | null = override && override.lunch !== undefined ? override.lunch : standard.lunch
  const stops: ProgramStop[] = base.map((s) => ({
    ...s,
    time: shiftHhmm(s.time, delay) ?? s.time,
    departAt: s.departAt ? shiftHhmm(s.departAt, delay) : null,
  }))
  const lunch = lunchSrc ? { start: shiftHhmm(lunchSrc.start, delay) ?? lunchSrc.start, end: shiftHhmm(lunchSrc.end, delay) ?? lunchSrc.end } : null
  return {
    day,
    stops,
    lunch,
    changed: !!override && (delay !== 0 || !!override.stops || override.lunch !== undefined || !!override.routeNote || override.cancelled),
    delayMin: delay,
    routeNote: override?.routeNote ?? null,
    cancelled: !!override?.cancelled,
  }
}

export type StopTiming = { arrive: number; depart: number }

/** Her durağın varış / ayrılış dakikası. */
export function stopTimings(stops: ProgramStop[]): StopTiming[] {
  return stops.map((s, i) => {
    const arrive = toMin(s.time)
    if (s.kind === 'departure' || i === 0) return { arrive, depart: arrive }
    if (i === stops.length - 1) return { arrive, depart: arrive }
    const explicit = s.departAt && isHhmm(s.departAt) ? toMin(s.departAt) : NaN
    const nextArrive = toMin(stops[i + 1].time)
    const guess = Math.max(arrive, nextArrive - DEFAULT_CRUISE_MIN)
    const depart = Number.isFinite(explicit) && explicit >= arrive && explicit <= nextArrive ? explicit : guess
    return { arrive, depart }
  })
}

export type TourState = {
  phase: PhaseKey
  /** before | atStop | cruising | after | cancelled */
  mode: 'before' | 'atStop' | 'cruising' | 'after' | 'cancelled'
  /** atStop: bulunulan durak; cruising: son ayrılan durak. */
  index: number
  nextIndex: number | null
  /** Bir sonraki olaya (kalkış / varış) kalan dakika. */
  minutesToNext: number | null
  /** Bulunulan duraktan tahmini ayrılışa kalan dakika. */
  minutesToLeave: number | null
  progress: number
  lunchNow: boolean
  lunchStartsIn: number | null
  timings: StopTiming[]
  doneIndexes: number[]
}

export function computeTourState(program: Pick<EffectiveProgram, 'stops' | 'lunch' | 'cancelled'>, nowMs: number): TourState {
  const stops = program.stops
  const timings = stopTimings(stops)
  const now = istanbulMinutes(nowMs)
  const base = { timings, lunchNow: false, lunchStartsIn: null as number | null, minutesToLeave: null as number | null }
  if (program.cancelled || stops.length < 2) {
    return { ...base, phase: 'cancelled', mode: 'cancelled', index: -1, nextIndex: null, minutesToNext: null, progress: 0, doneIndexes: [] }
  }
  const start = timings[0].depart
  const end = timings[timings.length - 1].arrive
  const lunch = program.lunch && isHhmm(program.lunch.start) && isHhmm(program.lunch.end) ? { s: toMin(program.lunch.start), e: toMin(program.lunch.end) } : null
  const lunchNow = !!lunch && now >= lunch.s && now < lunch.e
  const lunchStartsIn = lunch && now < lunch.s ? lunch.s - now : null
  const progress = Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start)))

  if (now < start) {
    const phase: PhaseKey = start - now <= BOARDING_WINDOW_MIN ? 'boarding' : 'before'
    return { ...base, lunchStartsIn, phase, mode: 'before', index: -1, nextIndex: 0, minutesToNext: start - now, progress: 0, doneIndexes: [] }
  }
  if (now >= end) {
    return { ...base, phase: 'after', mode: 'after', index: stops.length - 1, nextIndex: null, minutesToNext: null, progress: 1, doneIndexes: stops.map((_, i) => i) }
  }

  // Hangi durakta / hangi seyirde?
  let mode: TourState['mode'] = 'cruising'
  let index = 0
  for (let i = 1; i < stops.length; i++) {
    if (now >= timings[i].arrive && now < timings[i].depart) {
      mode = 'atStop'
      index = i
      break
    }
    if (now >= timings[i - 1].depart && now < timings[i].arrive) {
      mode = 'cruising'
      index = i - 1
      break
    }
  }
  const nextIndex = index + 1 < stops.length ? index + 1 : null
  const minutesToNext = nextIndex != null ? Math.max(0, timings[nextIndex].arrive - now) : null
  const minutesToLeave = mode === 'atStop' ? Math.max(0, timings[index].depart - now) : null
  const doneIndexes = stops.map((_, i) => i).filter((i) => (mode === 'atStop' ? i < index : i <= index))

  // İçerik evresi
  const swimStops = stops.map((s, i) => (s.swim ? i : -1)).filter((i) => i > 0)
  const firstSwim = swimStops[0] ?? 1
  const lastSwim = swimStops[swimStops.length - 1] ?? stops.length - 2
  const lastSwimDepart = timings[lastSwim]?.depart ?? end
  let phase: PhaseKey
  if (lunchNow) phase = 'lunch'
  else if (now >= lastSwimDepart || end - now <= RETURN_WINDOW_MIN) phase = 'returning'
  else if (now < timings[firstSwim].arrive) phase = 'boarding'
  else if (lunch ? now < lunch.s : mode === 'atStop' && index === firstSwim) phase = 'firstSwim'
  else phase = 'afternoon'

  return { ...base, lunchNow, lunchStartsIn, phase, mode, index, nextIndex, minutesToNext, minutesToLeave, progress, doneIndexes }
}

/** "1 sa 5 dk" / "1 h 5 min" */
export function formatDuration(min: number, locale: 'tr' | 'en'): string {
  const m = Math.max(0, Math.round(min))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (locale === 'en') return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`
  return h ? `${h} sa${r ? ` ${r} dk` : ''}` : `${r} dk`
}

/** Geri sayım "02:14:05" (saniyeli). */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/** Programın doğrulaması (admin kaydederken). */
export function validateStops(stops: ProgramStop[]): string | null {
  if (stops.length < 2) return 'Programda en az kalkış ve dönüş olmalı.'
  if (stops.length > 20) return 'En fazla 20 durak eklenebilir.'
  let prev = -1
  for (const [i, s] of stops.entries()) {
    if (!isHhmm(s.time)) return `${i + 1}. satırın saati SS:DD biçiminde olmalı.`
    if (!s.title?.tr?.trim()) return `${i + 1}. satırın adı boş.`
    const t = toMin(s.time)
    if (t <= prev) return `Saatler sıralı olmalı (${s.time}).`
    if (s.departAt) {
      if (!isHhmm(s.departAt)) return `${i + 1}. satırın ayrılış saati SS:DD biçiminde olmalı.`
      if (toMin(s.departAt) < t) return `${s.title.tr}: ayrılış, varıştan önce olamaz.`
      prev = toMin(s.departAt)
    } else prev = t
  }
  return null
}
