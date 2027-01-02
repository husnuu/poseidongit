/** T.C. kimlik numarası yardımcıları — tarayıcıda ve sunucuda ortak. */

/** Kimlik numarası vermeyen müşterinin faturasına yazılan numara. */
export const GENERIC_TCKN = '11111111111'

export function normalizeTckn(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\D/g, '').slice(0, 11) : ''
}

/** 11 hane, ilk hane 0 olamaz, son iki hane kontrol hanesidir. */
export function isValidTckn(value: string): boolean {
  if (!/^[1-9]\d{10}$/.test(value)) return false
  const d = Array.from(value, Number)
  const odd = d[0] + d[2] + d[4] + d[6] + d[8]
  const even = d[1] + d[3] + d[5] + d[7]
  if ((((odd * 7 - even) % 10) + 10) % 10 !== d[9]) return false
  return d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10]
}

export function maskTckn(value: string): string {
  return `*********${value.slice(-2)}`
}
