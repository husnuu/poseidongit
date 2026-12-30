import Anthropic from '@anthropic-ai/sdk'
import { SITE_LOCALES, type SiteLocale } from '@/lib/i18n/config'
import type { ReviewTranslations } from './types'

/**
 * Misafir yorumlarının yapay zekâ çevirisi (Claude). Yorum bir kez çevrilir ve
 * sonuç veritabanına yazılır; sayfa her açıldığında API'ye gidilmez.
 * Model REVIEWS_TRANSLATE_MODEL ile değiştirilebilir (ör. claude-haiku-5-5).
 */

const MODEL = process.env.REVIEWS_TRANSLATE_MODEL?.trim() || 'claude-opus-5-5'
/** Reddedilen istek sunucu tarafında yedek modelle yeniden denenir (Haiku'da yok). */
const SERVER_FALLBACK = !/haiku/i.test(MODEL)

const LANGUAGE_NAMES: Record<SiteLocale, string> = { tr: 'Turkish', en: 'English', de: 'German', ru: 'Russian' }

const SYSTEM = `You translate guest reviews of boat tours in Çeşme, Türkiye, for the tour company's website.
- Detect the language the review is written in and give its ISO 639-1 code.
- Translate the review into every requested language. Keep the guest's tone, meaning and level of formality; do not add, remove, soften or correct anything.
- Keep names of people, boats, coves and places as written (Çeşme, Alaçatı, Poseidon, captain or crew names).
- Keep emoji and line breaks. Do not add quotation marks.
- If the review is already in a requested language, return the original text unchanged for that language.`

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['source_language', 'translations'],
  properties: {
    source_language: { type: 'string', description: 'ISO 639-1 code of the review language, e.g. "tr", "en", "de", "ru", "fr".' },
    translations: {
      type: 'object',
      additionalProperties: false,
      required: [...SITE_LOCALES],
      properties: Object.fromEntries(SITE_LOCALES.map((l) => [l, { type: 'string' }])),
    },
  },
} as const

let client: Anthropic | null = null
function getClient(): Anthropic {
  client ??= new Anthropic()
  return client
}

export function isTranslationConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim() || process.env.ANTHROPIC_AUTH_TOKEN?.trim())
}

export type TranslationResult = {
  originalLanguage: string | null
  /** Orijinal dil dışındaki site dilleri. */
  translations: ReviewTranslations
}

/** Yorumu dört site diline çevirir. Hata olursa fırlatır (çağıran kaydeder ve sonra tekrar dener). */
export async function translateReview(comment: string): Promise<TranslationResult> {
  const text = comment.trim()
  if (!text) return { originalLanguage: null, translations: {} }

  const response = await getClient().beta.messages.create(
    {
      model: MODEL,
      max_tokens: 16000,
      ...(SERVER_FALLBACK ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Requested languages: ${SITE_LOCALES.map((l) => `${l} (${LANGUAGE_NAMES[l]})`).join(', ')}.\n\n<review>\n${text}\n</review>`,
        },
      ],
    },
    { timeout: 60_000 }
  )

  if (response.stop_reason === 'refusal') throw new Error('Çeviri reddedildi (refusal).')
  if (response.stop_reason === 'max_tokens') throw new Error('Çeviri yarım kaldı (max_tokens).')
  const block = response.content.find((b) => b.type === 'text')
  if (!block || block.type !== 'text') throw new Error('Çeviri yanıtı boş.')

  let parsed: { source_language?: unknown; translations?: Record<string, unknown> }
  try {
    parsed = JSON.parse(block.text)
  } catch {
    throw new Error('Çeviri yanıtı okunamadı.')
  }

  const lang = typeof parsed.source_language === 'string' ? parsed.source_language.trim().toLowerCase().slice(0, 8) : ''
  const originalLanguage = /^[a-z]{2,3}$/.test(lang) ? lang : null
  const translations: ReviewTranslations = {}
  for (const l of SITE_LOCALES) {
    if (l === originalLanguage) continue
    const v = parsed.translations?.[l]
    if (typeof v === 'string' && v.trim()) translations[l] = v.trim().slice(0, 4000)
  }
  return { originalLanguage, translations }
}
