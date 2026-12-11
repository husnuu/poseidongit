import {
  Beer,
  BottleWine,
  CakeSlice,
  Citrus,
  Coffee,
  CupSoda,
  GlassWater,
  IceCreamCone,
  Leaf,
  Martini,
  type LucideIcon,
} from 'lucide-react'
import type { MenuCategoryKey } from '@/lib/i18n/menuPageUi'

/**
 * Menü kategorilerinin sırası, ikonu ve başlık fotoğrafı.
 * Fotoğraflar `public/menu/categories/` altında, Pexels'ten (numara = pexels.com/photo/<numara>).
 */
export type MenuCategoryVisual = {
  key: MenuCategoryKey
  Icon: LucideIcon
  banner: string
  /** Fotoğrafın ortalama rengi: yüklenirken arka plan. */
  color: string
}

export const MENU_HERO = { src: '/menu/hero.jpg', color: '#66514a' } // 38879326

export const MENU_CATEGORIES: MenuCategoryVisual[] = [
  { key: 'kokteyller', Icon: Martini, banner: '/menu/categories/kokteyller.jpg', color: '#4a411e' }, // 36366519
  { key: 'mocktails', Icon: Citrus, banner: '/menu/categories/mocktails.jpg', color: '#5e4b49' }, // 14968356
  { key: 'alkollu_icecekler', Icon: Beer, banner: '/menu/categories/alkollu_icecekler.jpg', color: '#a28e78' }, // 21952119
  { key: 'soft_icecekler', Icon: GlassWater, banner: '/menu/categories/soft_icecekler.jpg', color: '#29221c' }, // 8880742
  { key: 'siseler', Icon: BottleWine, banner: '/menu/categories/siseler.jpg', color: '#640f11' }, // 6530930
  { key: 'soguk_kahveler', Icon: CupSoda, banner: '/menu/categories/soguk_kahveler.jpg', color: '#bab5b2' }, // 6070962
  { key: 'sicak_kahveler', Icon: Coffee, banner: '/menu/categories/sicak_kahveler.jpg', color: '#808281' }, // 1487118
  { key: 'premium_caylar', Icon: Leaf, banner: '/menu/categories/premium_caylar.jpg', color: '#886151' }, // 28836251
  { key: 'dondurmalar', Icon: IceCreamCone, banner: '/menu/categories/dondurmalar.jpg', color: '#eac53b' }, // 8093182
  { key: 'tatlilar', Icon: CakeSlice, banner: '/menu/categories/tatlilar.jpg', color: '#845834' }, // 31064613
]
