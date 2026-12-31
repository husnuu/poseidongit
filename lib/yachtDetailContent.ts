import type { PortableTextBlock } from '@portabletext/react'
import { portableTextToPlainText } from '@/lib/seo'
import { plainTextBlock } from '@/lib/yachtDefaults'
import type { SanityYachtCardRow, YachtRentalDocument } from '@/lib/yachtTypes'

const DEPOSIT = /kapora|deposit|anzahlung|kaution|предоплат|депозит|залог|аванс/i
const PERCENT = /%\s?(\d{1,2})(?!\d)|(\d{1,2})\s?%/

function blockText(block: PortableTextBlock): string {
  const children = Array.isArray(block.children) ? (block.children as { text?: unknown }[]) : []
  return children.map((c) => (typeof c.text === 'string' ? c.text : '')).join('').trim()
}

/** Teknenin kendi ödeme politikasında yazan kapora oranı ("%30"); yazmıyorsa null (oran uydurulmaz). */
export function yachtDepositPercent(yacht: YachtRentalDocument): string | null {
  for (const block of yacht.cancellationPaymentPolicies ?? []) {
    const text = blockText(block)
    const match = DEPOSIT.test(text) ? PERCENT.exec(text) : null
    if (match) return match[1] ?? match[2]
  }
  return null
}

/** Metne içerik girilirken yanlışlıkla kalmış ara başlıklar. */
const LEFTOVER_LABEL = /^(#+\s.*|uzun açıklama|kısa özet)$/i

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()

/** "Tekne detayları": kısa özet + uzun açıklama, düz paragraflar. Özet açıklamada zaten geçiyorsa tekrar edilmez. */
export function buildYachtDetailBlocks(yacht: YachtRentalDocument): PortableTextBlock[] {
  const full = (yacht.fullDescription ?? []).filter((b) => !LEFTOVER_LABEL.test(blockText(b)))
  const summary = (yacht.shortDescription ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !LEFTOVER_LABEL.test(line))
  if (!summary.length) return full
  const fullText = normalize(portableTextToPlainText(full) ?? '')
  if (fullText.includes(normalize(summary[0]).slice(0, 60))) return full
  const lead = summary.map((text, i) => plainTextBlock(`summary-${i}`, text))
  return [...lead, ...full]
}

const MAX_SIMILAR = 8

/** Benzer tekneler: yatta elle seçilenler önce; sonra aynı tip, ardından kapasitesi en yakın olanlar. */
export function pickSimilarYachts(yacht: YachtRentalDocument, all: SanityYachtCardRow[]): SanityYachtCardRow[] {
  const chosen = (yacht.relatedYachts ?? []).filter(
    (row): row is SanityYachtCardRow => row != null && row._id !== yacht._id && row.isActive !== false
  )
  const chosenIds = new Set(chosen.map((row) => row._id))
  const capacity = yacht.specifications?.capacity ?? 0
  const distance = (row: SanityYachtCardRow) =>
    (row.yachtType === yacht.yachtType ? 0 : 1000) + Math.abs((row.specifications?.capacity ?? 0) - capacity)
  const rest = all
    .filter((row) => row._id !== yacht._id && !chosenIds.has(row._id))
    .sort((a, b) => distance(a) - distance(b))
  return [...chosen, ...rest].slice(0, MAX_SIMILAR)
}
