import type { SiteLocale } from '@/lib/i18n/config'

/**
 * Poseidon 2'nin fotoğrafları, olanakları ve motor bilgisi. Sanity'deki tekne kaydının
 * fotoğraf ve olanak listesinin yerine geçer; uzunluk, tuvalet, mürettebat gibi
 * diğer özellikler Sanity'den gelmeye devam eder.
 */
export const POSEIDON_BOAT_NAME = 'Poseidon 2'

/** İlk fotoğraf pencerede büyük durur ve satırın küçük resmi olur. */
export const POSEIDON_BOAT_PHOTOS = [
  '/images/poseidon-2/koyda.jpg',
  '/images/poseidon-2/yandan.jpg',
  '/images/poseidon-2/seyirde.jpg',
  '/images/poseidon-2/ustten.jpg',
  '/images/poseidon-2/kic.jpg',
]

export const POSEIDON_BOAT_ENGINES = { count: 3, horsepower: 1750 }

export const POSEIDON_BOAT_AMENITIES: Record<SiteLocale, string[]> = {
  tr: [
    'Cabanalar',
    'Premium şezlonglar',
    'Geniş ön güneşlenme alanı',
    'Güneşlenme minderleri',
    'Loca ve masa düzeni',
    'Gölgelikli orta kat',
    'Kapalı alt salon',
    'Yüzme platformu ve merdivenleri',
    'Tatlı su duşu',
    'Soyunma kabini',
    'Bluetooth ses sistemi',
    'Wi-Fi',
    'İçecek satışı',
    'Buzdolabı',
    'Can yelekleri ve can simitleri',
  ],
  en: [
    'Cabanas',
    'Premium sun loungers',
    'Large sunbathing area at the front',
    'Sunbathing mattresses',
    'Booths and tables',
    'Shaded middle deck',
    'Enclosed lower saloon',
    'Swimming platform with ladders',
    'Freshwater shower',
    'Changing cabin',
    'Bluetooth sound system',
    'Wi-Fi',
    'Drinks for sale on board',
    'Refrigerator',
    'Life jackets and lifebuoys',
  ],
  de: [
    'Cabanas',
    'Premium-Sonnenliegen',
    'Große Sonnenfläche im vorderen Bereich',
    'Sonnenmatten',
    'Logen und Tische',
    'Beschattetes Mitteldeck',
    'Geschlossener Salon im Unterdeck',
    'Badeplattform mit Leitern',
    'Süßwasserdusche',
    'Umkleidekabine',
    'Bluetooth-Soundsystem',
    'WLAN',
    'Getränkeverkauf an Bord',
    'Kühlschrank',
    'Schwimmwesten und Rettungsringe',
  ],
  ru: [
    'Кабаны с навесом',
    'Премиальные шезлонги',
    'Просторная зона для загара в носовой части',
    'Матрасы для загара',
    'Ложи и столики',
    'Средняя палуба с навесом',
    'Закрытый салон на нижней палубе',
    'Платформа для купания с лестницами',
    'Душ с пресной водой',
    'Кабинка для переодевания',
    'Аудиосистема с Bluetooth',
    'Wi-Fi',
    'Продажа напитков на борту',
    'Холодильник',
    'Спасательные жилеты и круги',
  ],
}
