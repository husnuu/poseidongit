/**
 * temporary → daha sonra kendiliğinden yeniden denenir
 * permanent → yöneticinin bakması gerekir, kendiliğinden denenmez
 * auth      → Paraşüt hesabı yeniden bağlanmalı
 */
export type ParasutErrorKind = 'temporary' | 'permanent' | 'auth'

export class ParasutError extends Error {
  constructor(
    readonly kind: ParasutErrorKind,
    message: string,
    readonly status: number | null = null,
    /** 422 "bu anahtarla fatura zaten oluşturulmuş" yanıtındaki mevcut fatura. */
    readonly existingInvoiceId: string | null = null
  ) {
    super(message)
    this.name = 'ParasutError'
  }
}

export function isMissingTable(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /relation .* does not exist|Could not find the table/i.test(error.message ?? '')
  )
}
