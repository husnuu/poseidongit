'use client'

import type { LucideIcon } from 'lucide-react'
import {
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  BadgeCheck,
  BedDouble,
  Check,
  CircleArrowDown,
  CircleArrowUp,
} from 'lucide-react'
import YachtSheet from '@/components/yacht/YachtSheet'
import styles from '@/components/yacht/YachtSheet.module.css'
import type { YachtSortMode } from '@/lib/yachtListSort'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'

interface YachtRentalSortSheetProps {
  value: YachtSortMode
  onChange: (mode: YachtSortMode) => void
  onClose: () => void
  locale?: SiteLocale
}

export default function YachtRentalSortSheet({ value, onChange, onClose, locale = 'tr' }: YachtRentalSortSheetProps) {
  const ui = getYachtUi(locale)
  const options: { mode: YachtSortMode; label: string; Icon: LucideIcon }[] = [
    { mode: 'default', label: ui.sortDefault, Icon: BadgeCheck },
    { mode: 'price_asc', label: ui.sortPriceAsc, Icon: CircleArrowDown },
    { mode: 'price_desc', label: ui.sortPriceDesc, Icon: CircleArrowUp },
    { mode: 'capacity_asc', label: ui.sortCapacityAsc, Icon: ArrowDownNarrowWide },
    { mode: 'capacity_desc', label: ui.sortCapacityDesc, Icon: ArrowUpNarrowWide },
    { mode: 'cabins_asc', label: ui.sortCabinsAsc, Icon: BedDouble },
    { mode: 'cabins_desc', label: ui.sortCabinsDesc, Icon: BedDouble },
  ]

  return (
    <YachtSheet title={ui.sortTitle} closeLabel={ui.sortCloseAria} onClose={onClose}>
      <ul className={styles.options}>
        {options.map(({ mode, label, Icon }) => (
          <li key={mode}>
            <button
              type="button"
              aria-pressed={mode === value}
              onClick={() => {
                onChange(mode)
                onClose()
              }}
              className={`${styles.option} ${mode === value ? styles.optionSelected : ''}`}
            >
              <Icon strokeWidth={1.9} aria-hidden />
              <span>{label}</span>
              <span className={styles.radio} aria-hidden>
                <Check size={14} strokeWidth={3} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </YachtSheet>
  )
}
