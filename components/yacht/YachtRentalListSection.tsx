'use client'

import { useMemo, useState } from 'react'
import { ArrowUpDown, SlidersHorizontal } from 'lucide-react'
import { FilterBadge, FilterBar, FilterButton, ResultCount } from '@/components/ui/FilterBar'
import HomePopularYachtCard from '@/components/home/HomePopularYachtCard'
import ScrollReveal from '@/components/ui/ScrollReveal'
import type { YachtListCardItem } from '@/lib/yachtListPrice'
import YachtRentalFiltersSheet from '@/components/yacht/YachtRentalFiltersSheet'
import YachtRentalSortSheet from '@/components/yacht/YachtRentalSortSheet'
import { sortYachtList, type YachtSortMode } from '@/lib/yachtListSort'
import {
  buildYachtFilterGroups,
  countSelected,
  filterYachtList,
  type YachtFilterSelection,
} from '@/lib/yachtListFilters'
import { TOUR_RESULTS_COUNT } from '@/lib/tourCategories'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'

interface YachtRentalListSectionProps {
  yachts: YachtListCardItem[]
  emptyStateMessage: string
  locale?: SiteLocale
}

/** Özel tekne kiralama listesi: düğme sırası (Tümü, Filtreler, Sırala, tekne türleri), sonuç sayısı, kartlar. */
export default function YachtRentalListSection({
  yachts,
  emptyStateMessage,
  locale = 'tr',
}: YachtRentalListSectionProps) {
  const ui = getYachtUi(locale)
  const [openSheet, setOpenSheet] = useState<'filters' | 'sort' | null>(null)
  const [sort, setSort] = useState<YachtSortMode>('default')
  const [applied, setApplied] = useState<YachtFilterSelection>({})
  const [draft, setDraft] = useState<YachtFilterSelection>({})

  const groups = useMemo(() => buildYachtFilterGroups(yachts, locale), [yachts, locale])
  const typeOptions = groups.find((g) => g.id === 'type')?.options.filter((o) => o.id !== 'other') ?? []
  const visible = useMemo(
    () => sortYachtList(filterYachtList(yachts, groups, applied), sort),
    [yachts, groups, applied, sort]
  )

  if (yachts.length === 0) {
    return <p className="py-12 text-center text-black/60">{emptyStateMessage}</p>
  }

  const selectedCount = countSelected(applied)
  const onlyType = applied.type?.length === 1 ? applied.type[0] : null

  return (
    <>
      <FilterBar label={ui.filtersTitle}>
        <FilterButton active={selectedCount === 0} onClick={() => setApplied({})}>
          {ui.filterAll}
        </FilterButton>
        <FilterButton
          opensDialog
          /* Yalnızca tür seçiliyse türün kendi düğmesi dolu görünür. */
          active={selectedCount > (onlyType ? 1 : 0)}
          onClick={() => {
            setDraft(applied)
            setOpenSheet('filters')
          }}
        >
          <SlidersHorizontal strokeWidth={2.2} aria-hidden />
          {ui.filtersButton}
          {selectedCount > (onlyType ? 1 : 0) && <FilterBadge>{selectedCount}</FilterBadge>}
        </FilterButton>
        <FilterButton opensDialog active={sort !== 'default'} onClick={() => setOpenSheet('sort')}>
          <ArrowUpDown strokeWidth={2.2} aria-hidden />
          {ui.sortButton}
        </FilterButton>
        {typeOptions.map((option) => (
          <FilterButton
            key={option.id}
            active={onlyType === option.id}
            onClick={() => setApplied({ ...applied, type: onlyType === option.id ? [] : [option.id] })}
          >
            {option.label}
          </FilterButton>
        ))}
      </FilterBar>

      <ResultCount>{TOUR_RESULTS_COUNT[locale](visible.length)}</ResultCount>

      {visible.length === 0 ? (
        <p className="py-12 text-center text-black/60">{ui.noResultsMessage}</p>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-y-8 md:gap-x-8 lg:grid-cols-3 lg:gap-y-12">
          {visible.map((y, i) => (
            <ScrollReveal key={y._id} delayMs={(i % 3) * 80}>
              <HomePopularYachtCard yacht={y} locale={locale} />
            </ScrollReveal>
          ))}
        </div>
      )}

      {openSheet === 'filters' && (
        <YachtRentalFiltersSheet
          groups={groups}
          selection={draft}
          onChange={setDraft}
          onApply={() => {
            setApplied(draft)
            setOpenSheet(null)
          }}
          onClose={() => setOpenSheet(null)}
          resultCount={filterYachtList(yachts, groups, draft).length}
          locale={locale}
        />
      )}

      {openSheet === 'sort' && (
        <YachtRentalSortSheet value={sort} onChange={setSort} onClose={() => setOpenSheet(null)} locale={locale} />
      )}
    </>
  )
}
