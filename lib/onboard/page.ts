import { locationDisplayName } from '@/lib/qrMenu/config'
import type { QrLocation } from '@/lib/qrMenu/types'
import type { PortalLocation } from './types'

/** Konumun bölüm adı bilet sınıfıysa (Eco / Premium / First) ayrıca gösterilir. */
export function toPortalLocation(l: QrLocation): PortalLocation {
  const s = l.section.trim()
  const cls = /^eco/i.test(s) ? 'Eco' : /^premium/i.test(s) ? 'Premium' : /^first/i.test(s) ? 'First Class' : null
  return { name: locationDisplayName(l), section: s, deck: l.deck, label: l.label, ticketClass: cls }
}

export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}
