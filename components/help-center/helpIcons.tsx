import type { LucideIcon } from 'lucide-react'
import {
  Anchor,
  Baby,
  Backpack,
  Calendar,
  CalendarCheck2,
  CalendarX2,
  Clock,
  Compass,
  CreditCard,
  LifeBuoy,
  Map,
  MapPin,
  MessageCircle,
  Phone,
  Shield,
  Ship,
  Sparkles,
  Umbrella,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  Waves,
  type LucideProps,
} from 'lucide-react'

const ICON_MAP: Record<string, LucideIcon> = {
  anchor: Anchor,
  baby: Baby,
  calendar: Calendar,
  clock: Clock,
  compass: Compass,
  'credit-card': CreditCard,
  lifebuoy: LifeBuoy,
  'life-buoy': LifeBuoy,
  mappin: MapPin,
  'map-pin': MapPin,
  messagecircle: MessageCircle,
  'message-circle': MessageCircle,
  phone: Phone,
  ship: Ship,
  shield: Shield,
  sparkles: Sparkles,
  umbrella: Umbrella,
  usercheck: UserCheck,
  'user-check': UserCheck,
  users: Users,
  utensils: Utensils,
  waves: Waves,
}

/** Yardım konularının ikonları: tur ve yat sayfalarındaki bilgi satırlarıyla aynı set. */
const TOPIC_ICONS: Record<string, LucideIcon> = {
  'rezervasyon-bilet': CalendarCheck2,
  'tur-detaylari-program': Map,
  fiyatlandirma: Wallet,
  'iptal-degisiklik': CalendarX2,
  'pratik-bilgiler': Backpack,
  'ulasim-lokasyon': MapPin,
}

function normalizeIconKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-')
}

export function getHelpIcon(name?: string | null): LucideIcon {
  if (!name) return Sparkles
  return ICON_MAP[normalizeIconKey(name)] ?? Sparkles
}

type HelpIconProps = Omit<LucideProps, 'name'> & {
  /** Konu slug'ı; konunun kendi ikonu varsa `name` yerine o kullanılır. */
  topic?: string | null
  /** Sanity’deki ikon adı (Lucide `name` ile çakışmaması için ayrı prop). */
  name?: string | null
}

export function HelpIcon({ topic, name, className, ...rest }: HelpIconProps) {
  const Icon = (topic && TOPIC_ICONS[topic]) || getHelpIcon(name)
  return <Icon className={className} strokeWidth={1.75} aria-hidden {...rest} />
}
