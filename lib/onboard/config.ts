/**
 * Poseidon Onboard — sabitler ve varsayılan içerikler. Yönetim panelinden değiştirilen her bölüm
 * onboard_settings'te saklanır; boş bırakılan bölüm buradaki varsayılanla çalışır.
 */
import type {
  ConciergeServiceKey,
  ConciergeSettings,
  CtaKey,
  GuideItem,
  L10n,
  PhaseContent,
  PhaseKey,
  Promo,
  ReviewLinks,
  VesselMapSettings,
} from './types'

/** Portalın programı aldığı tur (Sanity slug). */
export const ONBOARD_TOUR_SLUG = 'cesme-tekne-turu'

export const ONBOARD_LIMITS = {
  conciergeNoteMax: 300,
  feedbackCommentMax: 1000,
  announcementMax: 400,
  defaultCooldownSec: 120,
}

export const ONBOARD_POLL_LIVE_MS = 30_000
export const ONBOARD_POLL_REQUEST_MS = 5_000

// ── Concierge ────────────────────────────────────────────────────────────────
export const CONCIERGE_SERVICES: ConciergeServiceKey[] = ['waiter', 'clean', 'napkins', 'glasses', 'help']

export const CONCIERGE_LABELS: Record<ConciergeServiceKey, L10n> = {
  waiter: { tr: 'Garson çağır', en: 'Call a waiter' },
  clean: { tr: 'Masamı temizlet', en: 'Clean my table' },
  napkins: { tr: 'Peçete iste', en: 'Bring napkins' },
  glasses: { tr: 'Boş bardakları aldır', en: 'Collect empty glasses' },
  help: { tr: 'Personelden yardım iste', en: 'Ask the crew for help' },
}

/** Personel ekranında kısa ad. */
export const CONCIERGE_STAFF_LABELS: Record<ConciergeServiceKey, string> = {
  waiter: 'Garson',
  clean: 'Masa temizliği',
  napkins: 'Peçete',
  glasses: 'Boş bardak',
  help: 'Yardım',
}

export const CONCIERGE_STATUS_LABELS = {
  new: 'Yeni',
  accepted: 'Kabul edildi',
  in_progress: 'İşlemde',
  done: 'Tamamlandı',
  cancelled: 'İptal',
} as const

export const DEFAULT_CONCIERGE: ConciergeSettings = { disabled: {}, cooldownSec: ONBOARD_LIMITS.defaultCooldownSec }

export function isConciergeService(v: unknown): v is ConciergeServiceKey {
  return typeof v === 'string' && (CONCIERGE_SERVICES as string[]).includes(v)
}

/** Bu bölümdeki (Eco / Premium / First Class …) misafire açık hizmetler. */
export function servicesForSection(settings: ConciergeSettings, section: string | null): ConciergeServiceKey[] {
  if (!section) return []
  const s = section.trim().toLocaleLowerCase('tr')
  return CONCIERGE_SERVICES.filter((k) => !(settings.disabled[k] ?? []).some((d) => d.trim().toLocaleLowerCase('tr') === s))
}

// ── Saate göre içerik ────────────────────────────────────────────────────────
export const PHASE_KEYS: PhaseKey[] = ['before', 'boarding', 'firstSwim', 'lunch', 'afternoon', 'returning', 'after', 'cancelled']

export const PHASE_LABELS: Record<PhaseKey, string> = {
  before: 'Tur başlamadan önce',
  boarding: 'Biniş ve ilk seyir',
  firstSwim: 'İlk yüzme molası',
  lunch: 'Öğle yemeği',
  afternoon: 'Öğleden sonra',
  returning: 'Limana dönüş',
  after: 'Tur bittikten sonra',
  cancelled: 'Tur yapılmıyor (güne özel iptal)',
}

export const CTA_KEYS: CtaKey[] = ['menu', 'program', 'explore', 'wifi', 'concierge', 'guide', 'feedback', 'yacht']
export const CTA_LABELS: Record<CtaKey, L10n> = {
  menu: { tr: 'Menüyü aç', en: 'Open the menu' },
  program: { tr: 'Tur programı', en: 'Tour programme' },
  explore: { tr: 'Koyları keşfet', en: 'Explore the bays' },
  wifi: { tr: 'Wi-Fi', en: 'Wi-Fi' },
  concierge: { tr: 'Ekibi çağır', en: 'Call the crew' },
  guide: { tr: 'Tekne rehberi', en: 'Boat guide' },
  feedback: { tr: 'Deneyiminizi değerlendirin', en: 'Rate your experience' },
  yacht: { tr: 'Özel yat kiralama', en: 'Private yacht charter' },
}

export const DEFAULT_PHASES: Record<PhaseKey, PhaseContent> = {
  before: {
    title: { tr: 'Welcome Aboard', en: 'Welcome Aboard' },
    body: { tr: 'Bugünkü tur programınızı keşfedin. Kalkışa kalan süreyi buradan takip edebilirsiniz.', en: 'Discover today’s tour programme and follow the countdown to departure.' },
    menuCategories: ['sicak_kahveler', 'soguk_kahveler'],
    ctas: ['program', 'wifi', 'guide'],
  },
  boarding: {
    title: { tr: 'Welcome Aboard', en: 'Welcome Aboard' },
    body: { tr: 'Tekneye hoş geldiniz. Bugünkü tur programınızı keşfedin; Wi-Fi bilgileri bir dokunuş uzağınızda.', en: 'Welcome on board. Discover today’s programme — the Wi-Fi details are one tap away.' },
    menuCategories: ['sicak_kahveler', 'soguk_kahveler', 'soft_icecekler'],
    ctas: ['program', 'wifi', 'menu'],
  },
  firstSwim: {
    title: { tr: 'Akvaryum Koyu’nu keşfedin', en: 'Discover Aquarium Bay' },
    body: { tr: 'İlk yüzme molasındayız. Molanın tahmini süresini ve sıradaki durağı aşağıda görebilirsiniz.', en: 'This is our first swim stop. See the estimated break time and the next stop below.' },
    menuCategories: ['soft_icecekler', 'soguk_kahveler'],
    ctas: ['explore', 'program'],
  },
  lunch: {
    title: { tr: 'Afiyet olsun!', en: 'Enjoy your meal!' },
    body: { tr: 'Yemeğinizin yanında içecek sipariş edebilirsiniz; siparişiniz bulunduğunuz yere getirilir.', en: 'Order a drink with your meal — we bring it to your seat.' },
    menuCategories: ['soft_icecekler', 'alkollu_icecekler', 'mocktails'],
    ctas: ['menu'],
  },
  afternoon: {
    title: { tr: 'Serinleme zamanı', en: 'Time to cool down' },
    body: { tr: 'Serinletici içecekler, dondurma ve kahveler bir dokunuşla yerinize gelsin. Sıradaki yüzme molasını kaçırmayın.', en: 'Cold drinks, ice cream and coffee delivered to your seat. Don’t miss the next swim stop.' },
    menuCategories: ['dondurmalar', 'soguk_kahveler', 'kokteyller'],
    ctas: ['menu', 'explore'],
  },
  returning: {
    title: { tr: 'Limana dönüyoruz', en: 'Heading back to port' },
    body: { tr: 'Bizimle denizin tadını çıkardığınız için teşekkür ederiz. Deneyiminizi değerlendirin, bir sonraki tatilinizi şimdiden planlayın.', en: 'Thank you for enjoying the sea with us. Rate your experience and start planning your next holiday.' },
    menuCategories: [],
    ctas: ['feedback', 'yacht'],
  },
  after: {
    title: { tr: 'Bizi tercih ettiğiniz için teşekkürler', en: 'Thank you for sailing with us' },
    body: { tr: 'Umarız harika bir gün geçirdiniz. Birkaç saniyenizi ayırıp deneyiminizi değerlendirir misiniz?', en: 'We hope you had a wonderful day. Could you take a moment to rate your experience?' },
    menuCategories: [],
    ctas: ['feedback', 'yacht'],
  },
  cancelled: {
    title: { tr: 'Bugünkü tur hakkında', en: 'About today’s tour' },
    body: { tr: 'Bugünkü programda değişiklik var. Ayrıntılar için duyurulara bakın ya da ekibimize danışın.', en: 'Today’s programme has changed. Please check the announcements or ask our crew.' },
    menuCategories: [],
    ctas: ['concierge'],
  },
}

// ── Tanıtım kartları ─────────────────────────────────────────────────────────
export const PROMO_KEYS: Promo['key'][] = ['yacht', 'sunset', 'upgrade', 'campaign']

export function defaultPromos(images: { yacht: string | null; sunset: string | null }): Promo[] {
  return [
    {
      key: 'yacht',
      enabled: true,
      title: { tr: 'Çeşme Yachting ile özel yat kiralama', en: 'Private yacht charter with Çeşme Yachting' },
      body: { tr: 'Sevdiklerinizle size özel bir gün: rotayı ve saati siz belirleyin.', en: 'A day just for you and your loved ones — you choose the route and the time.' },
      cta: { tr: 'Yatları incele', en: 'See the yachts' },
      href: '/yat-kiralama',
      imageUrl: images.yacht,
    },
    {
      key: 'sunset',
      enabled: true,
      title: { tr: 'Gün batımı turları', en: 'Sunset tours' },
      body: { tr: 'Çeşme’nin en güzel saatlerini denizden izleyin.', en: 'Watch Çeşme’s most beautiful hour from the sea.' },
      cta: { tr: 'Turu incele', en: 'See the tour' },
      href: '/tur/guenbatimi-turu',
      imageUrl: images.sunset,
    },
    {
      key: 'upgrade',
      enabled: true,
      title: { tr: 'Premium veya First Class’a geçin', en: 'Upgrade to Premium or First Class' },
      body: { tr: 'Müsaitlik varsa ekibimiz yerinizi bugün yükseltebilir.', en: 'If there is space, our crew can upgrade your seat today.' },
      cta: { tr: 'Ekibe sor', en: 'Ask the crew' },
      href: null,
      imageUrl: null,
    },
    {
      key: 'campaign',
      enabled: false,
      title: { tr: 'Sonraki rezervasyonunuza özel', en: 'For your next booking' },
      body: { tr: '', en: '' },
      cta: { tr: 'Rezervasyon yap', en: 'Book now' },
      href: '/',
      imageUrl: null,
    },
  ]
}

// ── Tekne rehberi ────────────────────────────────────────────────────────────
type BoatFacts = {
  wc: number | null
  amenities: string[]
  classBullets: Record<'eco' | 'premium' | 'first', string[]>
}

/**
 * Varsayılan rehber yalnızca sitede yazan bilgilerden oluşur (tekne özellikleri, tur SSS'si,
 * bilet sınıfı açıklamaları). Sitede bilgisi olmayan hizmetler (şarj noktası, yüzme platformu)
 * kapalı gelir; yönetim doğrulayıp açıklama yazınca açılır.
 */
export function defaultGuide(f: BoatFacts): GuideItem[] {
  const has = (word: string) => f.amenities.some((a) => a.toLocaleLowerCase('tr').includes(word))
  const join = (list: string[]) => list.filter(Boolean).join(' ')
  const items: GuideItem[] = [
    {
      key: 'bar',
      icon: 'bar',
      title: { tr: 'Bar', en: 'Bar' },
      body: {
        tr: 'İçecekler, kahveler, dondurma ve tatlılar bardan ücretli olarak alınır. Bulunduğunuz yerdeki QR kodla sipariş verip yerinize getirtebilirsiniz.',
        en: 'Drinks, coffee, ice cream and desserts are available at the bar for an extra charge. Order with the QR code at your seat and we bring it to you.',
      },
      deck: null,
      enabled: true,
      source: 'Tur SSS: içecekler ekstra ücretle',
    },
    {
      key: 'wc',
      icon: 'wc',
      title: { tr: 'Tuvaletler', en: 'Toilets' },
      body: f.wc
        ? { tr: `Teknede ${f.wc} tuvalet bulunur.`, en: `There are ${f.wc} toilets on board.` }
        : { tr: 'Teknede tuvalet bulunur.', en: 'There are toilets on board.' },
      deck: null,
      enabled: true,
      source: 'Tekne bilgisi (WC sayısı) ve tur SSS',
    },
    {
      key: 'changing',
      icon: 'changing',
      title: { tr: 'Soyunma kabini', en: 'Changing cabin' },
      body: { tr: 'Mayonuzu giymek ya da üzerinizi değiştirmek için soyunma kabinini kullanabilirsiniz.', en: 'Use the changing cabin to put on your swimwear or change.' },
      deck: null,
      enabled: true,
      source: 'Tur SSS: soyunma kabini',
    },
    {
      key: 'shower',
      icon: 'shower',
      title: { tr: 'Tatlı su duşu', en: 'Freshwater shower' },
      body: { tr: 'Denizden çıktıktan sonra tatlı su duşuyla tuzdan arınabilirsiniz.', en: 'Rinse off the salt with the freshwater shower after your swim.' },
      deck: null,
      enabled: true,
      source: 'Tur SSS: tatlı su duşu',
    },
    {
      key: 'shade',
      icon: 'shade',
      title: { tr: 'Kapalı oturma alanı', en: 'Covered seating' },
      body: { tr: 'Güneşten korunmak isteyenler için kapalı bir oturma alanı vardır; çocuklu aileler için de rahattır.', en: 'A covered seating area offers shade — comfortable for families with children.' },
      deck: { tr: 'Alt kat', en: 'Lower deck' },
      enabled: true,
      source: 'Tur SSS: alt katta kapalı oturma alanı',
    },
    {
      key: 'eco',
      icon: 'eco',
      title: { tr: 'Eco alanları', en: 'Eco areas' },
      body: {
        tr: join(f.classBullets.eco.map((b) => `${b.replace(/\.$/, '')}.`)) || 'Gölgelikli oturma alanları.',
        en: 'Shaded seating; tables or lounges for groups of 3–4 and sunbathing cushions for 1–2 guests.',
      },
      deck: { tr: 'Orta kat', en: 'Middle deck' },
      enabled: true,
      source: 'Bilet sınıfı açıklaması (Eco: orta kat, gölgelikli bölüm)',
    },
    {
      key: 'premium',
      icon: 'premium',
      title: { tr: 'Premium alan', en: 'Premium area' },
      body: {
        tr: join(f.classBullets.premium.map((b) => `${b.replace(/\.$/, '')}.`)) || 'Kişiye özel şezlonglar.',
        en: 'Personal sun loungers on the top deck with a wide terrace view — calmer and more relaxed.',
      },
      deck: { tr: 'En üst kat', en: 'Top deck' },
      enabled: true,
      source: 'Bilet sınıfı açıklaması (Premium)',
    },
    {
      key: 'first',
      icon: 'first',
      title: { tr: 'First Class güneşlenme alanı', en: 'First Class sun deck' },
      body: {
        tr: join(f.classBullets.first.map((b) => `${b.replace(/\.$/, '')}.`)) || 'Teknenin en özel bölümü.',
        en: 'The most secluded and private part of the boat, a favourite with couples. Guests aged 16 and over only.',
      },
      deck: null,
      enabled: true,
      source: 'Bilet sınıfı açıklaması (First)',
    },
    {
      key: 'safety',
      icon: 'safety',
      title: { tr: 'Güvenlik', en: 'Safety' },
      body: {
        tr: 'Teknede yeterli sayıda can yeleği, çocuklar için can yeleği ve kolluk bulunur. Yüzme molaları isteğe bağlıdır; yüzme bilmiyorsanız ekipmanı ekibimizden isteyin. Korkuluklar yüksektir. Acil bir durumda en yakın mürettebata doğrudan seslenin.',
        en: 'There are enough life jackets on board, including life jackets and armbands for children. Swim stops are optional — ask our crew for equipment if you can’t swim. In an emergency, call the nearest crew member directly.',
      },
      deck: null,
      enabled: true,
      source: 'Tekne bilgisi (can yelekleri) ve tur SSS',
    },
  ]
  if (has('güneşlenme')) {
    items.splice(5, 0, {
      key: 'sundeck',
      icon: 'sun',
      title: { tr: 'Ön güneşlenme alanı', en: 'Front sun deck' },
      body: { tr: 'Teknenin önünde geniş bir güneşlenme alanı vardır.', en: 'A spacious sunbathing area at the front of the boat.' },
      deck: null,
      enabled: true,
      source: 'Tekne bilgisi: geniş ön güneşlenme alanı',
    })
  }
  // Sitede bilgisi yok: yönetim doğrulayıp açana kadar müşteriye gösterilmez.
  items.push(
    {
      key: 'charging',
      icon: 'charging',
      title: { tr: 'Şarj noktaları', en: 'Charging points' },
      body: { tr: '', en: '' },
      deck: null,
      enabled: false,
      source: null,
    },
    {
      key: 'platform',
      icon: 'platform',
      title: { tr: 'Yüzme platformu', en: 'Swim platform' },
      body: { tr: '', en: '' },
      deck: null,
      enabled: false,
      source: null,
    },
  )
  return items
}

export const GUIDE_ICONS = ['bar', 'wc', 'changing', 'shower', 'shade', 'sun', 'eco', 'premium', 'first', 'safety', 'charging', 'platform', 'info'] as const

export const DEFAULT_EMERGENCY: L10n = {
  tr: 'Acil bir durumda dijital talep göndermeyin: en yakın mürettebata doğrudan seslenin ya da kaptan köşküne başvurun.',
  en: 'In an emergency, do not send a digital request — call the nearest crew member directly or go to the bridge.',
}

export const DEFAULT_LINKS = (google: string | null): ReviewLinks => ({ google, tripadvisor: null })

// ─── Canlı tekne haritası (VesselFinder) ─────────────────────────────────────
// Konum bilgisi yalnızca VesselFinder'ın kendi haritasından gelir; portal konum, hız veya rota üretmez.

export const ONBOARD_VESSEL = {
  name: 'Poseidon 2',
  mmsi: '271040005',
  callsign: 'TCA2326',
  mapUrl: 'https://www.vesselfinder.com/?mmsi=271040005',
  profileUrl: 'https://www.vesselfinder.com/vessels/details/271040005',
} as const

/** Haritayı çalıştıran ayrı sayfa (resmî aismap.js document.write kullandığı için React içine gömülemez). */
export const VESSEL_MAP_EMBED_PATH = '/onboard/harita'
export const VESSEL_MAP_HEIGHT = 450

/**
 * Resmî aismap.js ayarları (https://www.vesselfinder.com/embed). store_position kapalı: harita
 * misafirin son baktığı yeri hatırlamaz, her açılışta tekneye odaklanır.
 */
export const VESSEL_MAP_OPTIONS = {
  width: '100%',
  height: String(VESSEL_MAP_HEIGHT),
  zoom: '11',
  names: true,
  mmsi: ONBOARD_VESSEL.mmsi,
  show_track: true,
  store_position: false,
} as const

/** Ticari yayın izni VesselFinder'dan yazılı olarak alınana kadar harita kapalı; misafir bağlantıyı görür. */
export const DEFAULT_VESSEL_MAP: VesselMapSettings = { embed: false }
