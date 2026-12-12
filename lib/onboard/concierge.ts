import { getConciergeRequest, updateConciergeIf } from './db'
import type { ConciergeRequest, ConciergeStatus, CustomerConciergeRequest } from './types'

export type StaffConciergeAction = 'accept' | 'start' | 'done' | 'cancel'
export const STAFF_ACTIONS: StaffConciergeAction[] = ['accept', 'start', 'done', 'cancel']

export function toCustomerRequest(r: ConciergeRequest, mine: boolean): CustomerConciergeRequest & { mine: boolean } {
  return {
    id: r.id,
    service: r.service,
    note: mine ? r.note : null,
    status: r.status,
    createdAt: r.createdAt,
    acceptedAt: r.acceptedAt,
    doneAt: r.doneAt,
    cancelledAt: r.cancelledAt,
    mine,
  }
}

export type ActionResult = { ok: true; request: ConciergeRequest } | { ok: false; status: number; error: string; request?: ConciergeRequest }

/**
 * Personel / yönetim durum geçişi. Koşullu yazılır: iki garson aynı anda "Kabul et"e basarsa
 * biri kazanır, diğeri güncel durumu görür.
 */
export async function applyStaffAction(id: string, action: StaffConciergeAction, by: string): Promise<ActionResult> {
  const current = await getConciergeRequest(id)
  if (!current) return { ok: false, status: 404, error: 'Talep bulunamadı.' }
  const r = current.request
  if (r.status === 'done' || r.status === 'cancelled') {
    return { ok: false, status: 409, error: 'Bu talep zaten kapatılmış.', request: r }
  }
  if ((action === 'accept' && r.status !== 'new') || (action === 'start' && r.status === 'in_progress')) {
    const who = r.acceptedBy ? ` (${r.acceptedBy})` : ''
    const error = r.status === 'in_progress' ? `Bu talep zaten yolda${who}.` : `Bu talep zaten kabul edildi${who}.`
    return { ok: false, status: 409, error, request: r }
  }
  const now = new Date().toISOString()
  let from: ConciergeStatus[]
  let patch: Record<string, unknown>
  switch (action) {
    case 'accept':
      from = ['new']
      patch = { status: 'accepted', accepted_at: now, accepted_by: by }
      break
    case 'start':
      from = r.status === 'new' ? ['new'] : ['accepted']
      patch = { status: 'in_progress', started_at: now, ...(r.status === 'new' ? { accepted_at: now, accepted_by: by } : {}) }
      break
    case 'done':
      from = [r.status]
      patch = { status: 'done', done_at: now, done_by: by, ...(r.acceptedAt ? {} : { accepted_at: now, accepted_by: by }) }
      break
    case 'cancel':
      from = ['new', 'accepted', 'in_progress']
      patch = { status: 'cancelled', cancelled_at: now, cancelled_by: by }
      break
  }
  const updated = await updateConciergeIf(id, from, patch)
  if (!updated) {
    const fresh = await getConciergeRequest(id)
    return { ok: false, status: 409, error: 'Talep başka biri tarafından güncellendi.', request: fresh?.request }
  }
  return { ok: true, request: updated }
}
