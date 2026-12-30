/**
 * GET /api/cron/reviews — günlük misafir yorumu görevi:
 *   1. Dünden geriye 3 günlük turların misafirlerine değerlendirme daveti (e-posta)
 *   2. Henüz çevrilmemiş yorumların yapay zekâ çevirisi
 *   3. Google işletme puanı ve yorum sayısının güncellenmesi
 *
 * Tetikleme: Vercel Cron (vercel.json, her sabah) veya harici zamanlayıcı:
 *   GET …/api/cron/reviews  +  Authorization: Bearer CRON_SECRET
 */
import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { runReviewRequestSweep, translatePendingReviews } from '@/lib/reviews/sweep'
import { refreshGoogleStats } from '@/lib/reviews/google'
import { GOOGLE_RATINGS_TAG } from '@/lib/reviews/public'
import { ReviewsSetupError } from '@/lib/reviews/db'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 300

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  // Görev müşteriye e-posta gönderdiği için üretimde secret zorunlu.
  if (!secret) return process.env.NODE_ENV !== 'production'
  return request.headers.get('authorization') === `Bearer ${secret}`
}

async function step<T>(name: string, fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ReviewsSetupError) return { error: e.message }
    console.error(`[cron/reviews] ${name} failed`, e)
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const requests = await step('requests', runReviewRequestSweep)
  const translations = await step('translations', () => translatePendingReviews(40))
  const google = await step('google', refreshGoogleStats)
  if (!('error' in google) && google.updated > 0) revalidateTag(GOOGLE_RATINGS_TAG)
  const ok = ![requests, translations, google].some((r) => 'error' in r)
  return NextResponse.json({ ok, requests, translations, google }, { status: ok ? 200 : 500 })
}
