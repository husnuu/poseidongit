/** Liste sayfalarının üstündeki düğmeler (tur türü, ada, yat sırala/filtrele): ince çerçeve, seçiliyken dolu mavi. */
export function filterButtonClass(active: boolean): string {
  return [
    'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--primary,#2168b8)] px-3.5 text-[13px] font-semibold transition-colors sm:h-10 sm:px-4 sm:text-[14px]',
    active
      ? 'bg-[var(--primary,#2168b8)] text-white'
      : 'bg-white text-[var(--primary,#2168b8)] hover:bg-[var(--primary,#2168b8)]/[0.06]',
  ].join(' ')
}
