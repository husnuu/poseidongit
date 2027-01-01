'use client'

import { Check } from 'lucide-react'
import YachtSheet from '@/components/yacht/YachtSheet'
import styles from '@/components/yacht/YachtSheet.module.css'
import { countSelected, toggleSelected, type YachtFilterGroup, type YachtFilterSelection } from '@/lib/yachtListFilters'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'

interface YachtRentalFiltersSheetProps {
  groups: YachtFilterGroup[]
  /** Taslak seçim; "Sonuçları göster"e basılınca uygulanır. */
  selection: YachtFilterSelection
  onChange: (next: YachtFilterSelection) => void
  onApply: () => void
  onClose: () => void
  /** Taslak seçimle kalan tekne sayısı. */
  resultCount: number
  locale?: SiteLocale
}

export default function YachtRentalFiltersSheet({
  groups,
  selection,
  onChange,
  onApply,
  onClose,
  resultCount,
  locale = 'tr',
}: YachtRentalFiltersSheetProps) {
  const ui = getYachtUi(locale)

  return (
    <YachtSheet
      title={ui.filtersTitle}
      closeLabel={ui.filtersCloseAria}
      onClose={onClose}
      divider
      headAction={
        countSelected(selection) > 0 ? (
          <button type="button" onClick={() => onChange({})} className={styles.reset}>
            {ui.filtersClearButton}
          </button>
        ) : null
      }
      footer={
        <button type="button" onClick={onApply} className={styles.apply}>
          {ui.filtersApplyButtonWithCount(resultCount)}
        </button>
      }
    >
      <div className={styles.groups}>
        {groups.map((group) => (
          <fieldset key={group.id} className={styles.group}>
            <legend>{group.title}</legend>
            {group.options.map((option) => (
              <label key={option.id} className={styles.check}>
                <input
                  type="checkbox"
                  checked={selection[group.id]?.includes(option.id) ?? false}
                  onChange={() => onChange(toggleSelected(selection, group.id, option.id))}
                />
                <span className={styles.box} aria-hidden>
                  <Check size={16} strokeWidth={3} />
                </span>
                {option.label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </YachtSheet>
  )
}
