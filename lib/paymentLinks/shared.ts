/**
 * Ödeme linki — istemci ve sunucunun birlikte kullandığı saf yardımcılar.
 *
 * Ödeme linki ayrı bir tablo değildir: yönetici formu doldurunca `pending`
 * durumunda bir rezervasyon açılır ve müşteriye /odeme/<id>?token=… adresi
 * gönderilir. Müşteri ödeyince mevcut NestPay akışı kaydı "ödendi" yapar.
 */

export type DepositRule = { type: 'percentage' | 'fixed'; value: number }

/** deposit: turun kapora kuralı · full: toplamın tamamı · custom: yöneticinin yazdığı tutar. */
export type CollectMode = 'deposit' | 'full' | 'custom'

export const PAYMENT_LINK_LOCALES = ['tr', 'en', 'de', 'ru'] as const
export type PaymentLinkLocale = (typeof PAYMENT_LINK_LOCALES)[number]

/** Kapora kuralına göre şimdi alınacak tutar (toplamı aşmaz); kural yoksa null. */
export function depositFromRule(total: number, rule: DepositRule | null | undefined): number | null {
  if (!rule || !(total > 0) || !(rule.value > 0)) return null
  const raw = rule.type === 'fixed' ? Math.round(rule.value) : Math.round((total * rule.value) / 100)
  const amount = Math.min(Math.max(0, raw), total)
  return amount > 0 ? amount : null
}

export function depositRuleLabel(rule: DepositRule): string {
  return rule.type === 'fixed' ? `${rule.value.toLocaleString('tr-TR')} ₺` : `%${rule.value}`
}

/** Müşterinin linkten ödeyeceği tutarı çözer; geçersiz seçimde Türkçe hata döner. */
export function resolveCollectAmount(
  total: number,
  mode: CollectMode,
  customAmount: number | null | undefined,
  rule: DepositRule | null | undefined
): { ok: true; amount: number } | { ok: false; error: string } {
  if (!(total > 0)) return { ok: false, error: 'Toplam tutar girin.' }
  if (mode === 'full') return { ok: true, amount: total }
  if (mode === 'deposit') {
    const amount = depositFromRule(total, rule)
    if (amount == null) return { ok: false, error: 'Bu turda kapora kuralı yok; tutarın tamamını ya da başka bir tutar seçin.' }
    return { ok: true, amount }
  }
  const amount = Math.round(Number(customAmount) * 100) / 100
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Şimdi alınacak tutarı girin.' }
  if (amount > total) return { ok: false, error: 'Şimdi alınacak tutar toplamdan fazla olamaz.' }
  return { ok: true, amount }
}

/**
 * Kaydı yönetici mi açtı? Bu kayıtlarda tutarı yönetici belirlediği için özel tur
 * ve kapıda ödemeli turlarda da linkten ödeme alınır; ödenen tutar olarak kayıttaki
 * `paid_now` esas alınır.
 */
export function isAdminIssuedBooking(row: {
  source?: string | null
  created_by_admin?: boolean | null
} | null | undefined): boolean {
  return row?.created_by_admin === true && String(row.source ?? '').trim() === 'manual'
}
