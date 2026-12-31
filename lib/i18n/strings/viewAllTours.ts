import type { SiteLocale } from '@/lib/i18n/config'

/** İstemci bileşeni dosyasında durmamalı: sunucu bileşeni oradan aldığında değer boş gelir. */
export const VIEW_ALL_TOURS_LABEL: Record<SiteLocale, string> = {
  tr: 'Tüm Turları Görüntüle',
  en: 'View All Tours',
  de: 'Alle Touren anzeigen',
  ru: 'Посмотреть все туры',
}
