/**
 * Bütün e-postaların ortak düzeni (müşteri ve yönetici): beyaz zemin, üstte logo, büyük mavi
 * başlık, yuvarlak köşeli fotoğraf, ince çizgiyle ayrılan bölümler, koyu gri ikonlar.
 *
 * E-posta istemcileri için: tablo düzeni, satır içi stil, PNG görseller (Gmail SVG göstermez),
 * küçük ekranda tek sütun. Yazı tipi sitedekiyle aynı; destekleyen uygulamalarda yüklenir,
 * diğerlerinde cihazın kendi yazı tipi kullanılır.
 */
import { EMAIL_ASSET_BASE, emailIcon, emailLogo, type EmailIconName } from '@/lib/emailIcons'
import type { SiteLocale } from '@/lib/i18n/config'
import { FULL_ADDRESS_LINE } from '@/lib/seo/travelAgencyStructuredData'
import { getSiteName } from '@/lib/seo'

const SITE = 'https://cesmetekneturu.net'
const BLUE = '#2168b8'
const INK = '#131719'
const BODY = '#58595b'
const MUTED = '#6b7280'
const LINE = '#e4e8ec'
const BORDER = '#dfe3e8'
const FONT =
  "'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif"

const COMMON: Record<SiteLocale, { help: string; helpText: string; privacy: string; refund: string }> = {
  tr: {
    help: 'Yardıma mı ihtiyacınız var?',
    helpText: 'Bize telefon, WhatsApp veya e-posta ile ulaşabilirsiniz.',
    privacy: 'Gizlilik',
    refund: 'İptal ve iade',
  },
  en: {
    help: 'Need help?',
    helpText: 'You can reach us by phone, WhatsApp or email.',
    privacy: 'Privacy',
    refund: 'Cancellation and refunds',
  },
  de: {
    help: 'Brauchen Sie Hilfe?',
    helpText: 'Sie erreichen uns per Telefon, WhatsApp oder E-Mail.',
    privacy: 'Datenschutz',
    refund: 'Stornierung und Erstattung',
  },
  ru: {
    help: 'Нужна помощь?',
    helpText: 'Свяжитесь с нами по телефону, в WhatsApp или по электронной почте.',
    privacy: 'Конфиденциальность',
    refund: 'Отмена и возврат',
  },
}

export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Sitedeki gibi: "1.410 ₺". */
export function emailMoney(amount: number, currency = 'TRY', locale: SiteLocale = 'tr'): string {
  const tag = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', ru: 'ru-RU' }[locale]
  const value = amount.toLocaleString(tag, { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })
  return `${value}\u00a0${currency === 'TRY' ? '₺' : currency}`
}

const multiline = (s: string) => esc(s.trim()).replace(/\r?\n/g, '<br>')

export function supportContact(): { phone: string; email: string } {
  return {
    phone: process.env.SUPPORT_PHONE?.trim() || '+90 533 417 36 56',
    email: process.env.SUPPORT_EMAIL?.trim() || 'turkeycesme@hotmail.com',
  }
}

// ─── Parçalar ────────────────────────────────────────────────────────────────

const text = (html: string, style = '') =>
  `<p style="margin:0;font-family:${FONT};font-size:16px;line-height:1.6;color:${BODY};${style}">${html}</p>`

const table = (rows: string, style = '') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${style}">${rows}</table>`

/** İkonun üstteki yuvarlak hali: fotoğrafı olmayan e-postalarda başlığın üstünde durur. */
function badge(icon: EmailIconName, tone: 'gray' | 'green'): string {
  const bg = tone === 'green' ? '#e9f7ee' : '#f1f4f7'
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr><td width="56" height="56" align="center" valign="middle" bgcolor="${bg}" style="width:56px;height:56px;background:${bg};border-radius:28px;line-height:0;font-size:0;">${emailIcon(icon, 26, tone)}</td></tr></table>`
}

/** Başlık ve giriş yazısı. */
export function emailIntro(o: {
  title: string
  /** Girişin ilk satırı: "Merhaba Ayşe," */
  hello?: string
  text?: string
  icon?: EmailIconName
  iconTone?: 'gray' | 'green'
  /** Başlığın üstündeki küçük durum etiketi: "Ödeme bekleniyor". */
  status?: string
}): string {
  return `${o.icon ? badge(o.icon, o.iconTone ?? 'gray') : ''}${
    o.status
      ? `<p style="margin:0 0 14px;line-height:0;"><span style="display:inline-block;background:#fff4e2;color:#8a5300;font-family:${FONT};font-size:13px;font-weight:700;line-height:1;padding:8px 13px;border-radius:999px;">${esc(o.status)}</span></p>`
      : ''
  }<h1 class="em-title" style="margin:0;font-family:${FONT};font-size:30px;line-height:1.22;font-weight:800;letter-spacing:-0.02em;color:${BLUE};">${esc(o.title)}</h1>${
    o.hello || o.text
      ? text(
          `${o.hello ? `<strong style="color:${INK};font-weight:700;">${esc(o.hello)}</strong>${o.text ? '<br>' : ''}` : ''}${o.text ? multiline(o.text) : ''}`,
          'margin-top:14px;'
        )
      : ''
  }`
}

export function emailPhoto(url: string, alt: string): string {
  return `<img src="${esc(url)}" width="552" alt="${esc(alt)}" style="display:block;width:100%;max-width:552px;height:auto;border:0;outline:none;border-radius:16px;" />`
}

/** Bölüm başlığı: sitedeki ara başlıklar gibi koyu ve büyük harf (Türkçe i → İ). */
export function emailHeading(title: string, locale: SiteLocale = 'tr'): string {
  return `<h2 style="margin:0 0 16px;font-family:${FONT};font-size:17px;line-height:1.3;font-weight:800;letter-spacing:0.01em;color:${INK};">${esc(title.toLocaleUpperCase(locale))}</h2>`
}

/** Yan yana iki bilgi, arada ince çizgi: tarih | kalkış. */
export function emailPair(a: { label: string; value: string; sub?: string }, b?: { label: string; value: string; sub?: string }): string {
  const cell = (c: { label: string; value: string; sub?: string }, second: boolean) =>
    `<td width="${b ? '50%' : '100%'}" valign="top" style="vertical-align:top;${second ? `border-left:1px solid ${LINE};padding:2px 0 2px 24px;` : 'padding:2px 16px 2px 0;'}">
      <p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.4;color:${MUTED};">${esc(c.label)}</p>
      <p class="em-pair" style="margin:5px 0 0;font-family:${FONT};font-size:20px;line-height:1.3;font-weight:800;color:${INK};">${esc(c.value)}</p>
      ${c.sub ? `<p style="margin:3px 0 0;font-family:${FONT};font-size:14px;line-height:1.45;color:${BODY};">${esc(c.sub)}</p>` : ''}
    </td>`
  return table(`<tr>${cell(a, false)}${b ? cell(b, true) : ''}</tr>`)
}

export type EmailRow = {
  icon?: EmailIconName
  label: string
  value: string
  /** Değer tıklanabilir olsun (telefon, e-posta). */
  href?: string
  /** Toplam satırı gibi büyük ve kalın. */
  strong?: boolean
}

/** Bilgi satırları: solda ikon ve etiket, sağda değer. Değeri boş satır çizilmez. */
export function emailRows(rows: (EmailRow | null | undefined | false)[]): string {
  const list = rows.filter((r): r is EmailRow => !!r && r.value.trim() !== '')
  return table(
    list
      .map((r, i) => {
        // İlk satırın üstünde, son satırın altında boşluk yok: bölüm aralıkları eşit kalır.
        const top = i === 0 ? 0 : 13
        const end = i === list.length - 1 ? 0 : 13
        const line = i === 0 ? '' : `border-top:1px solid ${LINE};`
        const value = multiline(r.value)
        return `<tr>
      ${r.icon ? `<td width="34" valign="top" style="width:34px;padding:${top}px 0 ${end}px;${line}line-height:22px;font-size:15px;vertical-align:top;">${emailIcon(r.icon, 20)}</td>` : ''}
      <td valign="top" style="padding:${top}px 0 ${end}px;${line}font-family:${FONT};font-size:15px;line-height:22px;color:${r.strong ? INK : BODY};${r.strong ? 'font-weight:700;' : ''}vertical-align:top;width:34%;">${esc(r.label)}</td>
      <td valign="top" align="right" style="padding:${top}px 0 ${end}px 12px;${line}font-family:${FONT};font-size:${r.strong ? '18px' : '15px'};line-height:22px;font-weight:${r.strong ? '800' : '600'};color:${INK};text-align:right;vertical-align:top;word-break:break-word;">${
        r.href ? `<a href="${esc(r.href)}" target="_blank" style="color:${BLUE};text-decoration:none;">${value}</a>` : value
      }</td>
    </tr>`
      })
      .join('')
  )
}

/** İkonlu açıklamalar: kalın başlık, altında yazı (yardım merkezindeki gibi). */
export function emailFeatures(items: { icon: EmailIconName; title?: string; text: string }[]): string {
  return table(
    items
      .map(
        (it, i) => `<tr>
      <td width="42" valign="top" style="width:42px;padding:${i === 0 ? '0' : '18px'} 0 0;line-height:0;font-size:0;vertical-align:top;">${emailIcon(it.icon, 24)}</td>
      <td valign="top" style="padding:${i === 0 ? '0' : '18px'} 0 0;vertical-align:top;">
        ${it.title ? `<p style="margin:0;font-family:${FONT};font-size:16px;line-height:24px;font-weight:700;color:${INK};">${esc(it.title)}</p>` : ''}
        <p style="margin:0;font-family:${FONT};font-size:15px;line-height:24px;color:${BODY};">${multiline(it.text)}</p>
      </td>
    </tr>`
      )
      .join('')
  )
}

export function emailButton(label: string, href: string, kind: 'primary' | 'secondary' = 'primary'): string {
  const primary = kind === 'primary'
  return table(
    `<tr><td align="center" ${primary ? `bgcolor="${BLUE}"` : 'bgcolor="#ffffff"'} style="border-radius:12px;${
      primary ? `background-color:${BLUE};background-image:linear-gradient(to right,${BLUE},#4f8dc7);` : `background:#ffffff;border:1px solid ${BLUE};`
    }"><a href="${esc(href)}" target="_blank" style="display:block;padding:${primary ? '16px 24px' : '15px 24px'};font-family:${FONT};font-size:16px;line-height:1.25;font-weight:700;color:${primary ? '#ffffff' : BLUE};text-decoration:none;border-radius:12px;">${esc(label)}</a></td></tr>`
  )
}

export function emailLink(label: string, href: string): string {
  return `<a href="${esc(href)}" target="_blank" style="font-family:${FONT};font-size:15px;line-height:22px;font-weight:700;color:${BLUE};text-decoration:none;">${esc(label)}</a>`
}

/** İnce çerçeveli, yuvarlak köşeli kutu. */
export function emailBox(inner: string, padding = '24px'): string {
  return table(`<tr><td class="em-box" style="padding:${padding};border:1px solid ${BORDER};border-radius:16px;">${inner}</td></tr>`)
}

/** Kutu içinde küçük başlık + yazı (ne değişti, not, mesaj). */
export function emailNote(title: string, body: string): string {
  return emailBox(
    `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.4;color:${MUTED};">${esc(title)}</p>
     <p style="margin:6px 0 0;font-family:${FONT};font-size:16px;line-height:1.6;font-weight:600;color:${INK};">${multiline(body)}</p>`,
    '20px 22px'
  )
}

/** Büyük tutar + buton kutusu (ödeme linki). */
export function emailAmount(o: { label: string; amount: string; sub?: string; buttonLabel: string; href: string; secure: string }): string {
  return emailBox(
    `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.4;color:${BODY};">${esc(o.label)}</p>
     <p class="em-amount" style="margin:4px 0 0;font-family:${FONT};font-size:38px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;color:${INK};">${esc(o.amount)}</p>
     ${o.sub ? `<p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:${MUTED};">${esc(o.sub)}</p>` : ''}
     <div style="height:20px;line-height:20px;font-size:0;">&nbsp;</div>
     ${emailButton(o.buttonLabel, o.href)}
     <p style="margin:14px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${MUTED};">${emailIcon('lock', 15)}&nbsp; ${esc(o.secure)}</p>`
  )
}

/** Biniş kartı: solda bilgiler, kesik çizginin sağında QR (telefonda altta). */
export function emailTicket(o: {
  title: string
  code: string
  lines: { label: string; value: string }[]
  qrSrc?: string
  hint?: string
}): string {
  const info = `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.4;color:${MUTED};">${esc(o.title)}</p>
     <p style="margin:4px 0 0;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:800;letter-spacing:0.02em;color:${BLUE};">${esc(o.code)}</p>
     ${o.lines
       .filter((l) => l.value.trim())
       .map(
         (l) =>
           `<p style="margin:12px 0 0;font-family:${FONT};font-size:14px;line-height:1.4;color:${MUTED};">${esc(l.label)}<br><span style="font-size:16px;line-height:1.4;font-weight:700;color:${INK};">${esc(l.value)}</span></p>`
       )
       .join('')}`
  const qr = o.qrSrc
    ? `<td class="em-stub" width="200" align="center" valign="middle" style="width:200px;padding:24px;border-left:2px dashed ${BORDER};text-align:center;vertical-align:middle;">
        <img src="${esc(o.qrSrc)}" width="148" height="148" alt="QR" style="display:inline-block;width:148px;height:148px;border:0;" />
        ${o.hint ? `<p style="margin:8px 0 0;font-family:${FONT};font-size:13px;line-height:1.4;font-weight:600;color:${BODY};">${esc(o.hint)}</p>` : ''}
      </td>`
    : ''
  return table(
    `<tr><td class="em-main" valign="top" style="padding:24px;vertical-align:top;">${info}</td>${qr}</tr>`,
    `border:1px solid ${BORDER};border-radius:16px;`
  )
}

export function emailSmall(html: string): string {
  return `<p style="margin:0;font-family:${FONT};font-size:13px;line-height:1.6;color:${MUTED};">${html}</p>`
}

export function emailStars(links: string[]): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${links
    .map(
      (href, i) =>
        `<td style="padding:0 10px 0 0;"><a href="${esc(href)}" target="_blank" aria-label="${i + 1}/5" style="display:block;font-size:42px;line-height:46px;color:#f5a623;text-decoration:none;">&#9733;</a></td>`
    )
    .join('')}</tr></table>`
}

/** Parçalar arası boşluk. */
export const gap = (px: number) => `<div style="height:${px}px;line-height:${px}px;font-size:0;">&nbsp;</div>`

// ─── Sayfa ───────────────────────────────────────────────────────────────────

function helpBlock(locale: SiteLocale): string {
  const t = COMMON[locale]
  const { phone, email } = supportContact()
  const digits = phone.replace(/[^\d+]/g, '')
  const item = (icon: EmailIconName, href: string, label: string) =>
    `<td class="em-contact" style="padding:0 24px 0 0;font-family:${FONT};font-size:15px;line-height:24px;font-weight:600;white-space:nowrap;"><a href="${esc(href)}" target="_blank" style="color:${INK};text-decoration:none;">${emailIcon(icon, 20)}&nbsp;&nbsp;${esc(label)}</a></td>`
  return `${emailHeading(t.help, locale)}${text(esc(t.helpText), 'font-size:15px;')}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr>
      ${item('phone', `tel:${digits}`, phone)}
      ${item('whatsapp', `https://wa.me/${digits.replace(/\D/g, '')}`, 'WhatsApp')}
      ${item('mail', `mailto:${email}`, email)}
    </tr></table>`
}

/** Müşteri e-postalarının altı: sitenin alt bölümündeki renk geçişi. */
function customerFooter(locale: SiteLocale, why?: string): string {
  const t = COMMON[locale]
  const link = (href: string, label: string) =>
    `<a href="${esc(href)}" target="_blank" style="color:#ffffff;font-weight:600;text-decoration:underline;">${esc(label)}</a>`
  const p = (html: string, top: number) =>
    `<p style="margin:${top}px 0 0;font-family:${FONT};font-size:13px;line-height:1.6;color:#e6edf5;">${html}</p>`
  return table(
    `<tr><td class="em-foot" bgcolor="#2c5079" style="padding:28px;background-color:#2c5079;background-image:linear-gradient(to left,${BLUE},#373b44);border-radius:16px;">
      <p style="margin:0;font-family:${FONT};font-size:16px;line-height:1.4;font-weight:800;color:#ffffff;">${esc(getSiteName() || 'Poseidon')}</p>
      ${p(esc(FULL_ADDRESS_LINE), 6)}
      ${p(`${link(`${SITE}/yasal/gizlilik-politikasi`, t.privacy)} &nbsp;&nbsp; ${link(`${SITE}/yasal/iptal-ve-iade-politikasi`, t.refund)}`, 14)}
      ${why ? p(esc(why), 14) : ''}
      ${p(`&copy; ${new Date().getFullYear()} Hantal Turizm`, why ? 8 : 14)}
    </td></tr>`
  )
}

export function renderEmail(o: {
  locale: SiteLocale
  /** Tarayıcı/uygulama başlığı. */
  title: string
  /** Gelen kutusunda konunun yanında görünen kısa özet. */
  preheader?: string
  /** Aralarına ince çizgi konan bölümler; ilk bölüm başlık ve fotoğraf. */
  sections: (string | null | undefined | false)[]
  /** Yönetici e-postasında yardım ve renkli alt bölüm yoktur. */
  audience?: 'customer' | 'admin'
  /** Alt bölümdeki "bu e-postayı neden aldınız" notu. */
  footNote?: string
}): string {
  const admin = o.audience === 'admin'
  const sections = o.sections.filter((s): s is string => !!s)
  if (!admin) sections.push(helpBlock(o.locale))
  const row = (html: string, i: number) =>
    `<tr><td class="em-pad" style="padding:0 24px;">${
      i === 0 ? '' : `<div style="border-top:1px solid ${LINE};height:28px;line-height:28px;font-size:0;">&nbsp;</div>`
    }${html}${gap(28)}</td></tr>`

  return `<!DOCTYPE html>
<html lang="${o.locale}" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${esc(o.title)}</title>
  <style>
    @font-face { font-family:'Plus Jakarta Sans'; font-weight:400 800; font-style:normal; src:url('${EMAIL_ASSET_BASE}/plus-jakarta-sans.woff2') format('woff2'); }
    @media only screen and (max-width:600px) {
      .em-pad { padding-left:20px !important; padding-right:20px !important; }
      .em-title { font-size:26px !important; }
      .em-pair { font-size:17px !important; }
      .em-amount { font-size:32px !important; }
      .em-box, .em-main, .em-foot { padding-left:20px !important; padding-right:20px !important; }
      .em-main { display:block !important; }
      .em-stub { display:block !important; width:auto !important; border-left:0 !important; border-top:2px dashed ${BORDER} !important; }
      .em-contact { display:block !important; padding:6px 0 !important; }
    }
  </style>
  <!--[if mso]><style>* { font-family:Arial,sans-serif !important; }</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
${o.preheader ? `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#ffffff;mso-hide:all;">${esc(o.preheader)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;">
<tr><td align="center">
  <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;text-align:left;">
    <tr><td class="em-pad" style="padding:${admin ? '20px 24px 16px' : '24px 24px 20px'};">${emailLogo(getSiteName() || 'Poseidon', admin ? 120 : 150)}</td></tr>
    ${sections.map(row).join('\n')}
    <tr><td class="em-pad" style="padding:0 24px 32px;">${
      admin ? `<div style="border-top:1px solid ${LINE};height:16px;line-height:16px;font-size:0;">&nbsp;</div>${emailSmall(esc(o.footNote ?? 'Bu e-posta otomatik olarak gönderilmiştir.'))}` : customerFooter(o.locale, o.footNote)
    }</td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`
}
