/** Poseidon Onboard — istemci ve sunucuda ortak tipler (gizli veri yok). */

export type OnboardLocale = 'tr' | 'en'
export type L10n = { tr: string; en: string }

/** Tur programındaki bir durak. Saatler İstanbul saatiyle "SS:DD". */
export type ProgramStop = {
  id: string
  /** Varış saati (ilk satırda limandan kalkış saati). */
  time: string
  /** Duraktan ayrılış. Boşsa bir sonraki durağın saatinden seyir süresi düşülerek tahmin edilir. */
  departAt?: string | null
  kind: 'departure' | 'stop' | 'arrival'
  title: L10n
  description: L10n
  tag?: string | null
  /** Koyları keşfet rehberindeki koy (Sanity cove slug). */
  coveSlug?: string | null
  imageUrl?: string | null
  swim?: boolean
  lunch?: boolean
}

export type LunchWindow = { start: string; end: string }

export type DayProgram = {
  stops: ProgramStop[]
  lunch: LunchWindow | null
}

/** Admin'in o güne özel müdahalesi. */
export type DayOverride = {
  day: string
  delayMin: number
  stops: ProgramStop[] | null
  lunch: LunchWindow | null | undefined
  routeNote: L10n | null
  cancelled: boolean
  updatedAt: string | null
  updatedBy: string | null
}

/** Müşteriye giden, o günün geçerli programı (gecikme uygulanmış). */
export type EffectiveProgram = DayProgram & {
  day: string
  changed: boolean
  delayMin: number
  routeNote: L10n | null
  cancelled: boolean
}

export type PhaseKey = 'before' | 'boarding' | 'firstSwim' | 'lunch' | 'afternoon' | 'returning' | 'after' | 'cancelled'
export type CtaKey = 'menu' | 'program' | 'wifi' | 'explore' | 'feedback' | 'yacht' | 'concierge' | 'guide'

export type PhaseContent = {
  title: L10n
  body: L10n
  /** Öne çıkarılacak menü kategorileri (ör. öğlede içecekler). */
  menuCategories: string[]
  ctas: CtaKey[]
}

export type ConciergeServiceKey = 'waiter' | 'clean' | 'napkins' | 'glasses' | 'help'
export type ConciergeStatus = 'new' | 'accepted' | 'in_progress' | 'done' | 'cancelled'

export type ConciergeSettings = {
  /** Hizmet → kapalı olduğu bölümler (Eco, Premium, First Class …). */
  disabled: Partial<Record<ConciergeServiceKey, string[]>>
  /** Tamamlanan talepten sonra aynı hizmet için bekleme (sn). */
  cooldownSec: number
}

export type GuideItem = {
  key: string
  icon: string
  title: L10n
  body: L10n
  deck: L10n | null
  enabled: boolean
  /** Sitede karşılığı olan bilgi mi (varsayılanlar), yoksa yönetimin eklediği mi. */
  source?: string | null
}

export type PromoKey = 'yacht' | 'sunset' | 'upgrade' | 'campaign'
export type Promo = {
  key: PromoKey
  enabled: boolean
  title: L10n
  body: L10n
  cta: L10n
  /** Site içi yol (/yat-kiralama) ya da tam adres. upgrade: concierge'e yönlendirir. */
  href: string | null
  imageUrl: string | null
}

export type WifiInfo = { enabled: boolean; ssid: string; password: string; note: L10n }

/** Canlı tekne haritası (VesselFinder). `embed` kapalıyken misafir yalnızca VesselFinder bağlantısını görür. */
export type VesselMapSettings = { embed: boolean }
export type VesselInfo = { name: string; mmsi: string; mapUrl: string; profileUrl: string; embed: boolean }
export type ReviewLinks = { google: string | null; tripadvisor: string | null }

export type Announcement = {
  id: string
  text: L10n
  level: 'info' | 'warning'
  startsAt: string
  endsAt: string
  isActive: boolean
  createdAt: string
  createdBy: string | null
}

/** Misafire giden duyuru: kimin yazdığı ve yönetim alanları dışarı verilmez. */
export type PublicAnnouncement = Pick<Announcement, 'id' | 'text' | 'level' | 'startsAt' | 'endsAt'>

export type ConciergeRequest = {
  id: string
  service: ConciergeServiceKey
  note: string | null
  location: { id: string | null; code: string; section: string; deck: string | null; kind: string; label: string; name: string }
  locale: OnboardLocale
  status: ConciergeStatus
  acceptedAt: string | null
  acceptedBy: string | null
  startedAt: string | null
  doneAt: string | null
  doneBy: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  createdAt: string
  updatedAt: string
}

/** Müşterinin görebildiği talep bilgisi. */
export type CustomerConciergeRequest = Pick<ConciergeRequest, 'id' | 'service' | 'note' | 'status' | 'createdAt' | 'acceptedAt' | 'doneAt' | 'cancelledAt'>

export type FeedbackEntry = {
  id: string
  rating: number
  comment: string | null
  location: { code: string | null; section: string | null; label: string | null }
  locale: OnboardLocale
  businessDate: string
  createdAt: string
}

/** Portala sunucudan bir kez gelen içerik (Sanity + ayarlar). */
export type CoveGuide = {
  slug: string
  title: L10n
  description: L10n
  imageUrl: string | null
  highlights: string[]
  activities: string[]
  /** Sitedeki koy sayfası (dile göre). */
  href: L10n
}

export type OnboardContent = {
  tourTitle: L10n
  boatName: string | null
  boatImageUrl: string | null
  meetingPoint: string | null
  boardingTime: string | null
  standard: DayProgram
  coves: CoveGuide[]
  guide: GuideItem[]
  phases: Record<PhaseKey, PhaseContent>
  promos: Promo[]
  wifi: WifiInfo | null
  links: ReviewLinks
  vessel: VesselInfo
  emergency: L10n
  conciergeServices: ConciergeServiceKey[]
  faqs: { q: L10n; a: L10n }[]
  contact: { phone: string | null; whatsapp: string | null }
  logoUrl: string | null
}

/** Portalın gösterdiği konum (konum QR kodundan). */
export type PortalLocation = { name: string; section: string; deck: string | null; label: string; ticketClass: string | null }

/** Sık yenilenen canlı bilgi (/api/onboard/live). */
export type OnboardLive = {
  serverTime: string
  program: EffectiveProgram
  announcements: PublicAnnouncement[]
  ordering: { open: boolean; message: string | null; soldOut: string[] } | null
}
