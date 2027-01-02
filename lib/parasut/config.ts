import { getBaseUrl } from '@/lib/seo'

/**
 * Paraşüt bağlantı ayarları. Anahtarlar tanımlı değilse fatura sistemi tamamen kapalıdır:
 * ödeme akışı etkilenmez, müşteriye T.C. kimlik alanı gösterilmez.
 */
export interface ParasutConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
  authUrl: string
  tokenUrl: string
  apiUrl: string
}

export function parasutConfig(): ParasutConfig | null {
  const clientId = process.env.PARASUT_CLIENT_ID?.trim()
  const clientSecret = process.env.PARASUT_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  const idBase = (process.env.PARASUT_ID_URL?.trim() || 'https://id.parasut.com').replace(/\/$/, '')
  const oidc = `${idBase}/realms/parasut/protocol/openid-connect`
  return {
    clientId,
    clientSecret,
    // Paraşüt başvurusunda kayıtlı adresle birebir aynı olmalı.
    redirectUri: process.env.PARASUT_REDIRECT_URI?.trim() || `${getBaseUrl()}/api/parasut/callback`,
    authUrl: `${oidc}/auth`,
    tokenUrl: `${oidc}/token`,
    apiUrl: (process.env.PARASUT_API_URL?.trim() || 'https://api.parasut.com/v4').replace(/\/$/, ''),
  }
}

export function isParasutConfigured(): boolean {
  return parasutConfig() !== null
}
