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

/** Instagram uygulama ikonu: renk geçişli kare, içinde beyaz makine. */
function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width={24} height={24} aria-hidden>
      <defs>
        <linearGradient id="ig-renk" x1="3" y1="23" x2="21" y2="1" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fdc468" />
          <stop offset="0.3" stopColor="#f58529" />
          <stop offset="0.6" stopColor="#dd2a7b" />
          <stop offset="0.85" stopColor="#8134af" />
          <stop offset="1" stopColor="#515bd4" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="5.5" fill="url(#ig-renk)" />
      <g stroke="#fff" strokeWidth={1.7}>
        <rect x="4.6" y="4.6" width="14.8" height="14.8" rx="4.2" />
        <circle cx="12" cy="12" r="3.6" />
      </g>
      <circle cx="16.4" cy="7.6" r="1.05" fill="#fff" />
    </svg>
  )
}

/** "05334173656" → "+90 533 417 36 56". Türkiye numarası değilse olduğu gibi kalır. */
function displayPhone(value: string): string {
  const digits = value.replace(/\D/g, '').replace(/^(?:0090|90|0)(?=\d{10}$)/, '')
  const m = /^(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(digits)
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : value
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
      value: displayPhone(data.phone),
      href: `tel:${data.phone.replace(/\s/g, '')}`,
      aria: `${labels.ariaCall}: ${data.phone}`,
    })
  }
  if (whatsappHref) {
    const number = displayPhone(data.whatsapp || data.phone || '')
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
      valueClassName: 'bg-[linear-gradient(90deg,#f2a33c,#e8662a_28%,#d62976_55%,#8134af_82%,#5b51d8)] bg-clip-text text-transparent',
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
    <aside
      className="min-w-0 self-start rounded-[8px] bg-[#f6f6f8] px-6 py-8 sm:px-8 sm:pb-11"
      style={{ fontFamily: 'var(--font-family)' }}
      aria-label={labels.sidebarAria}
    >
      <ul className="m-0 flex list-none flex-col gap-[30px] p-0">
        {rows.map((row) => (
          <li key={row.key} className="flex gap-6 text-[var(--secondary,#131719)] [&_svg]:h-6 [&_svg]:w-6">
            <span className="mt-0.5 flex-shrink-0">{row.icon}</span>
            <div className="min-w-0">
              <p className="m-0 text-[16px] font-extrabold uppercase leading-5">{row.title}</p>
              {row.href ? (
                <a
                  href={row.href}
                  aria-label={row.aria}
                  {...(row.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className={`inline-block text-[16px] font-bold leading-[21px] no-underline [overflow-wrap:anywhere] hover:underline ${row.valueClassName ?? 'text-[var(--primary,#2168b8)]'}`}
                >
                  {row.value}
                </a>
              ) : (
                <p className="m-0 text-[16px] font-medium leading-[21px]">{row.value}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
