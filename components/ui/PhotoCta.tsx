import Image from 'next/image'
import Link from 'next/link'
import { POSEIDON_BOAT_PHOTOS } from '@/lib/poseidonBoat'

type PhotoCtaProps = {
  heading: string
  body: string
  photoAlt: string
  primary: { href: string; label: string }
  secondary?: { href: string; label: string }
}

/** Sayfa sonu çağrısı (koylar, hakkımızda): solda metin ve düğmeler, sağda teknenin fotoğrafı. */
export default function PhotoCta({ heading, body, photoAlt, primary, secondary }: PhotoCtaProps) {
  const button =
    'inline-flex h-11 items-center justify-center rounded-lg px-6 text-[13px] font-extrabold uppercase tracking-[0.04em] transition'
  return (
    <section className="grid overflow-hidden rounded-2xl bg-[#eef6fb] md:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-9 sm:px-10 md:py-14 lg:px-14">
        <h2 className="tourSectionHeading" style={{ marginBottom: 12 }}>
          {heading}
        </h2>
        <p className="m-0 max-w-[46ch] text-[16px] leading-relaxed text-[var(--text-color,#58595b)]">{body}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={primary.href}
            className={`${button} bg-[linear-gradient(to_right,var(--primary,#2168b8),#4f8dc7)] text-white hover:brightness-110`}
          >
            {primary.label}
          </Link>
          {secondary ? (
            <Link
              href={secondary.href}
              className={`${button} border border-[var(--primary,#2168b8)] bg-white text-[var(--primary,#2168b8)] hover:bg-[#f4f9fd]`}
            >
              {secondary.label}
            </Link>
          ) : null}
        </div>
      </div>
      <div className="relative order-first h-[220px] md:order-none md:h-auto md:min-h-[320px]">
        <Image
          src={POSEIDON_BOAT_PHOTOS[0]}
          alt={photoAlt}
          fill
          sizes="(max-width: 768px) 100vw, 600px"
          className="object-cover"
        />
      </div>
    </section>
  )
}
