import type { YachtListCardItem } from '@/lib/yachtListPrice'
import { effectiveYachtListAdvertisedPrice } from '@/lib/yachtListPrice'
import type { SiteLocale } from '@/lib/i18n/config'
import { getYachtUi } from '@/lib/i18n/yachtUi'
import { yachtTypeLabel } from '@/lib/yachtTypes'

export type YachtFilterGroupId = 'type' | 'port' | 'price' | 'capacity' | 'cabins'

export interface YachtFilterOption {
  id: string
  label: string
  matches: (yacht: YachtListCardItem) => boolean
}

export interface YachtFilterGroup {
  id: YachtFilterGroupId
  title: string
  options: YachtFilterOption[]
}

/** Grup başına işaretli kutular; boş grup süzme yapmaz. */
export type YachtFilterSelection = Partial<Record<YachtFilterGroupId, string[]>>

const TYPE_ORDER = ['gulet', 'motoryacht', 'sailing', 'catamaran', 'other']

function portOf(yacht: YachtListCardItem): string | null {
  return yacht.marina?.trim() || yacht.locationTitle?.trim() || null
}

function within(value: number | null | undefined, min: number, max: number): boolean {
  return typeof value === 'number' && value >= min && value <= max
}

/** Fiyatlara göre birbirini izleyen en çok 4 aralık. */
function priceOptions(yachts: YachtListCardItem[], locale: SiteLocale): YachtFilterOption[] {
  const ui = getYachtUi(locale)
  const prices = yachts
    .map(effectiveYachtListAdvertisedPrice)
    .filter((p): p is number => p != null)
    .sort((a, b) => a - b)
  const limits = [...new Set([0.25, 0.5, 0.75, 1].map((q) => prices[Math.floor((prices.length - 1) * q)]))]
  const amount = (n: number) => n.toLocaleString(ui.numberLocale)
  return limits
    .filter((limit) => limit != null)
    .map((limit, i) => {
      const above = i === 0 ? null : limits[i - 1]
      return {
        id: `p${limit}`,
        label: above == null ? ui.filterUpTo(`${amount(limit)} ₺`) : `${amount(above)} – ${amount(limit)} ₺`,
        matches: (y) => {
          const price = effectiveYachtListAdvertisedPrice(y)
          return price != null && price <= limit && (above == null || price > above)
        },
      }
    })
}

/** Filtre penceresindeki gruplar; yalnızca listede karşılığı olan seçenekler gösterilir. */
export function buildYachtFilterGroups(yachts: YachtListCardItem[], locale: SiteLocale = 'tr'): YachtFilterGroup[] {
  const ui = getYachtUi(locale)
  const ports = [...new Set(yachts.map(portOf).filter((p): p is string => p != null))].sort((a, b) =>
    a.localeCompare(b, locale)
  )

  const groups: YachtFilterGroup[] = [
    {
      id: 'type',
      title: ui.filtersTypeTitle,
      options: TYPE_ORDER.map((type) => ({
        id: type,
        label: type === 'other' ? ui.filtersTypeOther : yachtTypeLabel(type, locale),
        matches: (y) => (y.yachtType || 'other') === type,
      })),
    },
    {
      id: 'port',
      title: ui.filtersPortTitle,
      options: ports.map((port) => ({ id: port, label: port, matches: (y) => portOf(y) === port })),
    },
    { id: 'price', title: ui.filtersDailyPriceTitle, options: priceOptions(yachts, locale) },
    {
      id: 'capacity',
      title: ui.filtersCapacityTitle,
      options: ([['1–4', 1, 4], ['5–8', 5, 8], ['9–12', 9, 12], ['13+', 13, Infinity]] as const).map(
        ([range, min, max]) => ({
          id: range,
          label: ui.filterPeopleRange(range),
          matches: (y) => within(y.specifications?.capacity, min, max),
        })
      ),
    },
    {
      id: 'cabins',
      title: ui.filtersCabinsTitle,
      options: ([['1–2', 1, 2], ['3–4', 3, 4], ['5+', 5, Infinity]] as const).map(([range, min, max]) => ({
        id: range,
        label: ui.filterCabinsRange(range),
        matches: (y) => within(y.specifications?.cabins, min, max),
      })),
    },
  ]

  return groups
    .map((group) => ({ ...group, options: group.options.filter((o) => yachts.some(o.matches)) }))
    .filter((group) => group.options.length > 1)
}

/** Aynı gruptaki kutulardan biri, farklı grupların hepsi tutmalı. */
export function filterYachtList(
  list: YachtListCardItem[],
  groups: YachtFilterGroup[],
  selection: YachtFilterSelection
): YachtListCardItem[] {
  const active = groups
    .map((group) => group.options.filter((o) => selection[group.id]?.includes(o.id)))
    .filter((options) => options.length > 0)
  return list.filter((y) => active.every((options) => options.some((o) => o.matches(y))))
}

export function countSelected(selection: YachtFilterSelection): number {
  return Object.values(selection).reduce((n, ids) => n + ids.length, 0)
}

export function toggleSelected(
  selection: YachtFilterSelection,
  group: YachtFilterGroupId,
  id: string
): YachtFilterSelection {
  const ids = selection[group] ?? []
  return { ...selection, [group]: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] }
}
