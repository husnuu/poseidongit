import { NextResponse } from 'next/server'
import { isIdentityFieldAvailable } from '@/lib/parasut/identity'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Ödeme formlarında "Faturam T.C. kimlik numarama kesilsin" seçeneği gösterilsin mi? */
export async function GET() {
  const tckn = await isIdentityFieldAvailable().catch(() => false)
  return NextResponse.json({ tckn }, { headers: { 'Cache-Control': 'public, max-age=60' } })
}
