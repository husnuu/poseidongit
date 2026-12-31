import type { ReactNode } from 'react'
import { Clock, Mail, MapPin, Phone, Youtube } from 'lucide-react'
import type { ContactPageUiStrings } from '@/lib/i18n/strings/contactPage'
import WhatsappGlyph from '@/components/ui/WhatsappGlyph'
import { buildWhatsAppHref } from '@/lib/buildWhatsAppHref'

// schemaTypes/contactPage.ts'deki instagramLabel/youtubeLabel alanlarının
// hiç değiştirilmemiş varsayılan metinleri; gerçek içerik sayılmaz.
const PLACEHOLDER_INSTAGRAM_LABEL = 'Follow us on Instagram'
const PLACEHOLDER_YOUTUBE_LABEL = 'Find us on Youtube'

export interface ContactSidebarData {
  locationMapLink?: string | null
  email?: string | null
  businessHours?: string | null
  address?: string | null
  phone?: string | null
  whatsapp?: string | null
  youtubeUrl?: string | null
  youtubeLabel?: string | null
  instagramUrl?: string | null
  instagramLabel?: string | null
}

export type ContactSidebarLabels = Pick<
  ContactPageUiStrings,
  | 'sidebarAria'
  | 'rowEmail'
  | 'rowHours'
  | 'rowAddress'
  | 'rowPhone'
  | 'rowWhatsapp'
  | 'rowFriends'
  | 'rowInspired'
  | 'ariaEmailSend'
  | 'ariaOpenMaps'
  | 'ariaCall'
  | 'ariaWhatsapp'
  | 'ariaYoutube'
  | 'ariaInstagram'
  | 'instagramFallbackLabel'
  | 'youtubeFallbackLabel'
>

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="url(#ig-renk)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={24} height={24} aria-hidden>
      <defs>
        <linearGradient id="ig-renk" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f58529" />
          <stop offset="0.5" stopColor="#dd2a7b" />
          <stop offset="1" stopColor="#8134af" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <path d="M17.5 6.5h.01" />
    </svg>
  )
}

type Row = {
  key: string
  icon: ReactNode
  title: string
  value: string
  href?: string
  aria?: string
  external?: boolean
  valueClassName?: string
}

/** Sağdaki açık gri panel: her satırda ikon, başlık ve tıklanabilir bilgi. */
export default function ContactSidebar({ data, labels }: { data: ContactSidebarData; labels: ContactSidebarLabels }) {
  const whatsappHref = buildWhatsAppHref(data.whatsapp)
  const mapHref =
    data.locationMapLink?.trim() ||
    (data.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.address)}` : undefined)
  const customLabel = (value: string | null | undefined, placeholder: string, fallback: string) =>
    value?.trim() && value.trim() !== placeholder ? value.trim() : fallback

  const rows: Row[] = []
  if (data.email) {
    rows.push({
      key: 'email',
      icon: <Mail aria-hidden />,
      title: labels.rowEmail,
      value: data.email,
      href: `mailto:${data.email}`,
      aria: `${labels.ariaEmailSend}: ${data.email}`,
    })
  }
  if (data.businessHours) {
    rows.push({ key: 'hours', icon: <Clock aria-hidden />, title: labels.rowHours, value: data.businessHours })
  }
  if (data.address) {
    rows.push({
      key: 'address',
      icon: <MapPin aria-hidden />,
      title: labels.rowAddress,
      value: data.address,
      href: mapHref,
      aria: `${labels.ariaOpenMaps}: ${data.address}`,
      external: true,
    })
  }
  if (data.phone) {
    rows.push({
      key: 'phone',
      icon: <Phone aria-hidden />,
      title: labels.rowPhone,
      value: data.phone,
      href: `tel:${data.phone.replace(/\s/g, '')}`,
      aria: `${labels.ariaCall}: ${data.phone}`,
    })
  }
  if (whatsappHref) {
    const number = data.whatsapp || data.phone || ''
    rows.push({
      key: 'whatsapp',
      icon: <WhatsappGlyph />,
      title: labels.rowWhatsapp,
      value: number,
      href: whatsappHref,
      aria: `${labels.ariaWhatsapp}: ${number}`,
      external: true,
    })
  }
  if (data.instagramUrl) {
    const text = customLabel(data.instagramLabel, PLACEHOLDER_INSTAGRAM_LABEL, labels.instagramFallbackLabel)
    rows.push({
      key: 'instagram',
      icon: <InstagramIcon />,
      title: labels.rowInspired,
      value: text,
      href: data.instagramUrl,
      aria: `${labels.ariaInstagram}: ${text}`,
      external: true,
      valueClassName: 'bg-[linear-gradient(90deg,#d6541c,#dd2a7b_45%,#8134af)] bg-clip-text text-transparent',
    })
  }
  if (data.youtubeUrl) {
    const text = customLabel(data.youtubeLabel, PLACEHOLDER_YOUTUBE_LABEL, labels.youtubeFallbackLabel)
    rows.push({
      key: 'youtube',
      icon: <Youtube aria-hidden />,
      title: labels.rowFriends,
      value: text,
      href: data.youtubeUrl,
      aria: `${labels.ariaYoutube}: ${text}`,
      external: true,
    })
  }
  if (!rows.length) return null

  return (
    <aside className="min-w-0 self-start rounded-[10px] bg-[#f6f6f8] px-6 py-7 sm:p-8" aria-label={labels.sidebarAria}>
      <ul className="m-0 flex list-none flex-col gap-7 p-0">
        {rows.map((row) => (
          <li key={row.key} className="flex gap-4 text-[var(--secondary,#131719)] [&_svg]:h-6 [&_svg]:w-6">
            <span className="flex-shrink-0">{row.icon}</span>
            <div className="min-w-0">
              <p className="m-0 text-[15px] font-extrabold uppercase leading-6">{row.title}</p>
              {row.href ? (
                <a
                  href={row.href}
                  aria-label={row.aria}
                  {...(row.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className={`mt-1 inline-block text-[15px] font-bold leading-6 no-underline [overflow-wrap:anywhere] hover:underline ${row.valueClassName ?? 'text-[var(--primary,#2168b8)]'}`}
                >
                  {row.value}
                </a>
              ) : (
                <p className="m-0 mt-1 text-[15px] leading-6 text-[#58595b]">{row.value}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
