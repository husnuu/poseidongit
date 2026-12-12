import { getLocationByCode, getSoldOutIds, QrSetupError } from '@/lib/qrMenu/db'
import { orderingState } from '@/lib/qrMenu/orders'
import type { QrLocation } from '@/lib/qrMenu/types'
import { getDayOverride, listLiveAnnouncements, OnboardSetupError } from './db'
import { effectiveProgram, istanbulDay } from './tourState'
import type { Announcement, DayOverride, DayProgram, OnboardLive, PublicAnnouncement } from './types'

/**
 * Sık değişen bilgi: bugünün geçerli programı (yönetimin güne özel müdahalesi + gecikme),
 * yayındaki duyurular ve (konum QR'ında) sipariş alımının durumu. Tablolar kurulmamışsa
 * standart program ile çalışır; portal hiçbir durumda boş kalmaz.
 */
export async function buildLive(standard: DayProgram, location: QrLocation | null, now = new Date()): Promise<OnboardLive> {
  const day = istanbulDay(now.getTime())
  let override: DayOverride | null = null
  let announcements: Announcement[] = []
  try {
    ;[override, announcements] = await Promise.all([getDayOverride(day), listLiveAnnouncements(now)])
  } catch (e) {
    if (!(e instanceof OnboardSetupError)) throw e
  }
  let ordering: OnboardLive['ordering'] = null
  if (location) {
    try {
      const [state, soldOut] = await Promise.all([orderingState(location), getSoldOutIds()])
      ordering = { open: state.open, message: state.message, soldOut: Array.from(soldOut) }
    } catch (e) {
      if (!(e instanceof QrSetupError)) throw e
      ordering = { open: false, message: null, soldOut: [] }
    }
  }
  const publicAnnouncements: PublicAnnouncement[] = announcements.map(({ id, text, level, startsAt, endsAt }) => ({ id, text, level, startsAt, endsAt }))
  return { serverTime: now.toISOString(), program: effectiveProgram(standard, override, day), announcements: publicAnnouncements, ordering }
}

/** Konum QR kodu (yoksa / pasifse null). QR tabloları yoksa da null. */
export async function findLocation(code: string | null | undefined): Promise<QrLocation | null> {
  const c = (code ?? '').trim().toLowerCase()
  if (!/^[a-z0-9]{6,16}$/.test(c)) return null
  try {
    const loc = await getLocationByCode(c)
    return loc && loc.isActive ? loc : null
  } catch (e) {
    if (e instanceof QrSetupError) return null
    throw e
  }
}
