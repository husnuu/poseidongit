/**
 * POST /api/reviews/submit — misafirin değerlendirmesi (multipart/form-data).
 * Alanlar: token, rating (1–5), comment, displayName, consent ("1"), photos (en çok 6 görsel).
 * Davet bağlantısındaki token rezervasyona bağlıdır; her rezervasyon tek yorum gönderebilir.
 */
import { NextResponse, after } from 'next/server'
import { revalidateTag } from 'next/cache'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import {
  ReviewsSetupError,
  findRequestByToken,
  getReviewByRequest,
  getReviewSettings,
  insertReview,
  removePhotos,
  uploadPhoto,
} from '@/lib/reviews/db'
import { notifyAdminsNewReview } from '@/lib/reviews/email'
import { translateAndSave } from '@/lib/reviews/sweep'
import { GUEST_REVIEWS_TAG } from '@/lib/reviews/public'
import { MAX_COMMENT, MAX_PHOTOS } from '@/lib/reviews/text'
import type { ReviewPhoto, ReviewStatus } from '@/lib/reviews/types'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const NO_STORE = { 'Cache-Control': 'no-store' }
const MAX_FILE_BYTES = 8 * 1024 * 1024

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: NO_STORE })
}

function cleanText(v: FormDataEntryValue | null, max: number): string {
  if (typeof v !== 'string') return ''
  // Kontrol karakterleri (satır sonu hariç) atılır; fazla boş satırlar sadeleşir.
  return v
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)
}

async function processPhoto(file: File, folder: string): Promise<ReviewPhoto> {
  const input = Buffer.from(await file.arrayBuffer())
  // rotate(): EXIF yönüne göre çevirir. sharp çıktıya meta veri (konum/GPS dahil) yazmaz.
  const base = sharp(input, { failOn: 'error', limitInputPixels: 80_000_000 }).rotate()
  const full = await base.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true })
  const thumb = await base.clone().resize({ width: 480, height: 480, fit: 'cover' }).webp({ quality: 72 }).toBuffer()
  const id = randomUUID()
  const path = `${folder}/${id}.webp`
  const thumbPath = `${folder}/${id}-t.webp`
  await uploadPhoto(path, full.data, 'image/webp')
  await uploadPhoto(thumbPath, thumb, 'image/webp')
  return { path, thumbPath, width: full.info.width, height: full.info.height }
}

export async function POST(request: Request) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return bad('Form okunamadı.')
  }

  const token = typeof form.get('token') === 'string' ? String(form.get('token')) : ''
  const rating = Number(form.get('rating'))
  const comment = cleanText(form.get('comment'), MAX_COMMENT)
  const displayName = cleanText(form.get('displayName'), 60).replace(/\s+/g, ' ')
  const consent = form.get('consent') === '1'
  const files = form.getAll('photos').filter((f): f is File => typeof f === 'object' && f !== null && 'arrayBuffer' in f && f.size > 0)

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad('Puan 1 ile 5 arasında olmalı.')
  if (!displayName) return bad('Ad gerekli.')
  if (files.length > MAX_PHOTOS) return bad(`En fazla ${MAX_PHOTOS} fotoğraf eklenebilir.`)
  if (files.some((f) => f.size > MAX_FILE_BYTES)) return bad('Fotoğraflardan biri çok büyük.')
  if (files.some((f) => f.type && !f.type.startsWith('image/'))) return bad('Yalnızca fotoğraf eklenebilir.')

  try {
    const req = await findRequestByToken(token)
    if (!req) return bad('Değerlendirme bağlantısı geçersiz.', 404)
    if (await getReviewByRequest(req.id)) return NextResponse.json({ error: 'Bu tur için değerlendirme zaten gönderildi.', already: true }, { status: 409, headers: NO_STORE })

    const photos: ReviewPhoto[] = []
    try {
      for (const f of files) photos.push(await processPhoto(f, req.id))
    } catch (e) {
      await removePhotos(photos.flatMap((p) => [p.path, p.thumbPath]))
      if (e instanceof ReviewsSetupError) throw e
      console.warn('[reviews/submit] fotoğraf işlenemedi', e instanceof Error ? e.message : e)
      return bad('Fotoğraflardan biri açılamadı. Lütfen başka bir fotoğraf seçin.', 422)
    }

    const settings = await getReviewSettings()
    const status: ReviewStatus = consent && rating >= 4 ? (settings.autoPublish ? 'published' : 'pending') : 'private'

    const review = await insertReview({
      requestId: req.id,
      bookingId: req.bookingId,
      tourId: req.tourId,
      tourTitle: req.tourTitle,
      tourDate: req.tourDate,
      displayName,
      rating,
      comment: comment || null,
      locale: req.locale,
      consentPublic: consent,
      status,
      photos,
    })
    if (!review) {
      await removePhotos(photos.flatMap((p) => [p.path, p.thumbPath]))
      return NextResponse.json({ error: 'Bu tur için değerlendirme zaten gönderildi.', already: true }, { status: 409, headers: NO_STORE })
    }

    if (status === 'published') revalidateTag(GUEST_REVIEWS_TAG)
    after(async () => {
      await translateAndSave(review)
      await notifyAdminsNewReview(review)
    })

    return NextResponse.json({ ok: true, status }, { headers: NO_STORE })
  } catch (e) {
    if (e instanceof ReviewsSetupError) return bad('Değerlendirme şu an alınamıyor. Lütfen daha sonra tekrar deneyin.', 503)
    console.error('[reviews/submit]', e)
    return bad('Sunucu hatası. Lütfen tekrar deneyin.', 500)
  }
}
