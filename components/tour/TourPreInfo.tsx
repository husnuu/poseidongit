import { Backpack, Clock, CupSoda, MapPin, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { SiteLocale } from '@/lib/i18n/config'
import type { KnowBeforeIcon, KnowBeforeItem } from '@/lib/i18n/tourKnowBefore'
import type { TourMeetingPoint } from '@/lib/tourMeetingPoint'
import TourMeetingMap from '@/components/tour/TourMeetingMap'

const ICONS: Record<KnowBeforeIcon, LucideIcon> = {
  clock: Clock,
  backpack: Backpack,
  cup: CupSoda,
}

const TEXT: Record<SiteLocale, { heading: string; meeting: string; pickup: string; openMap: string }> = {
  tr: { heading: 'Tur öncesi bilgiler', meeting: 'Buluşma Noktası', pickup: 'Alım Noktaları', openMap: "Google Haritalar'da aç" },
  en: { heading: 'Before your tour', meeting: 'Meeting Point', pickup: 'Pick-up Points', openMap: 'Open in Google Maps' },
  de: { heading: 'Vor der Tour', meeting: 'Treffpunkt', pickup: 'Abholpunkte', openMap: 'In Google Maps öffnen' },
  ru: { heading: 'Перед туром', meeting: 'Место встречи', pickup: 'Точки сбора', openMap: 'Открыть в Google Картах' },
}

function Row({ icon: Icon, title, id, children }: { icon: LucideIcon; title: string; id?: string; children: ReactNode }) {
  return (
    <li id={id} className="flex scroll-mt-28 items-start gap-4">
      <Icon className="mt-0.5 h-6 w-6 flex-shrink-0 text-[#52565c]" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 flex-1 text-[16px] font-medium leading-[1.7] text-[#58595b] sm:text-base sm:leading-relaxed">
        <p className="mb-1.5 font-bold leading-snug text-[#4b4f55]">{title}</p>
        {children}
      </div>
    </li>
  )
}

/** Tur sayfası "Tur öncesi bilgiler": buluşma noktası (harita linkiyle), biniş, yanınıza alın, yiyecek & içecek. */
export default function TourPreInfo({
  locale,
  meetingPoint,
  items,
}: {
  locale: SiteLocale
  meetingPoint: TourMeetingPoint | null
  items: KnowBeforeItem[] | null
}) {
  if (!meetingPoint && !items?.length) return null
  const text = TEXT[locale]

  return (
    <section aria-labelledby="pre-info-heading">
      <h2 id="pre-info-heading" className="tourSectionHeading">
        {text.heading}
      </h2>
      <ul className="space-y-[30px] sm:space-y-6">
        {meetingPoint ? (
          <Row id="meeting-point" icon={MapPin} title={meetingPoint.kind === 'pickup' ? text.pickup : text.meeting}>
            {meetingPoint.kind === 'pickup' ? (
              <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
                {meetingPoint.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              meetingPoint.lines.map((line) => <p key={line}>{line}</p>)
            )}
            {meetingPoint.mapHref ? (
              <a
                href={meetingPoint.mapHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-block font-bold text-[#2168b8] hover:underline"
              >
                {text.openMap}
              </a>
            ) : null}
            {meetingPoint.map ? (
              <TourMeetingMap map={meetingPoint.map} label={text.meeting} mapHref={meetingPoint.mapHref} locale={locale} />
            ) : null}
          </Row>
        ) : null}
        {items?.map((item) => (
          <Row key={item.icon} icon={ICONS[item.icon]} title={item.title}>
            <p>{item.text}</p>
          </Row>
        ))}
      </ul>
    </section>
  )
}
