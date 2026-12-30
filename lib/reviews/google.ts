import { getReviewSettings, saveGoogleStats } from './db'

/**
 * Google işletme puanı ve yorum sayısı — Places API (New).
 * GOOGLE_PLACES_API_KEY gerekir (Google Cloud'da "Places API (New)" açık olmalı).
 * Günlük görev her bağlı işletme için tek istek atar; Google'ın aylık ücretsiz
 * kullanım payının çok altında kalır.
 */

const API = 'https://places.googleapis.com/v1'

export function googleApiKey(): string | null {
  return process.env.GOOGLE_PLACES_API_KEY?.trim() || null
}

type PlaceResponse = {
  id?: string
  displayName?: { text?: string }
  formattedAddress?: string
  rating?: number
  userRatingCount?: number
  googleMapsUri?: string
  error?: { message?: string; status?: string }
}

async function placesFetch(url: string, fieldMask: string, init?: { method: 'POST'; body: unknown }): Promise<unknown> {
  const key = googleApiKey()
  if (!key) throw new Error('GOOGLE_PLACES_API_KEY tanımlı değil.')
  const res = await fetch(url, {
    method: init?.method ?? 'GET',
    headers: {
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': fieldMask,
      ...(init ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } }
  if (!res.ok) throw new Error(data.error?.message || `Google yanıtı: HTTP ${res.status}`)
  return data
}

export type PlaceDetails = {
  placeId: string
  name: string | null
  address: string | null
  rating: number | null
  reviewCount: number | null
  mapsUrl: string | null
}

function mapPlace(p: PlaceResponse): PlaceDetails {
  return {
    placeId: p.id ?? '',
    name: p.displayName?.text ?? null,
    address: p.formattedAddress ?? null,
    rating: typeof p.rating === 'number' ? p.rating : null,
    reviewCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
    mapsUrl: p.googleMapsUri ?? null,
  }
}

export async function fetchPlace(placeId: string): Promise<PlaceDetails> {
  const data = (await placesFetch(
    `${API}/places/${encodeURIComponent(placeId)}?languageCode=tr`,
    'id,displayName,formattedAddress,rating,userRatingCount,googleMapsUri'
  )) as PlaceResponse
  return mapPlace({ ...data, id: data.id || placeId })
}

/** Yönetim panelinde işletmeyi adıyla bulmak için. */
export async function searchPlaces(query: string): Promise<PlaceDetails[]> {
  const data = (await placesFetch(
    `${API}/places:searchText`,
    'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri',
    { method: 'POST', body: { textQuery: query, languageCode: 'tr', regionCode: 'TR', pageSize: 6 } }
  )) as { places?: PlaceResponse[] }
  return (data.places ?? []).map(mapPlace).filter((p) => p.placeId)
}

export type GoogleRefreshSummary = { places: number; updated: number; failed: number; skipped?: string }

/** Ayarlardaki tüm bağlı işletmelerin puanını günceller. */
export async function refreshGoogleStats(): Promise<GoogleRefreshSummary> {
  if (!googleApiKey()) return { places: 0, updated: 0, failed: 0, skipped: 'GOOGLE_PLACES_API_KEY yok' }
  const settings = await getReviewSettings()
  let updated = 0
  let failed = 0
  for (const place of settings.googlePlaces) {
    try {
      const d = await fetchPlace(place.placeId)
      if (d.rating == null || d.reviewCount == null) throw new Error('Google bu işletme için puan döndürmedi.')
      await saveGoogleStats(place.placeId, {
        name: d.name,
        rating: Math.round(d.rating * 10) / 10,
        reviewCount: d.reviewCount,
        mapsUrl: d.mapsUrl,
        fetchedAt: new Date().toISOString(),
        error: null,
      })
      updated += 1
    } catch (e) {
      failed += 1
      // Son başarılı puan korunur; yalnızca hata yazılır.
      await saveGoogleStats(place.placeId, { error: e instanceof Error ? e.message.slice(0, 300) : String(e) }).catch(() => {})
      console.error('[reviews/google]', place.placeId, e)
    }
  }
  return { places: settings.googlePlaces.length, updated, failed }
}
