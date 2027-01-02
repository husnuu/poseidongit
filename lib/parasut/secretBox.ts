import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { parasutConfig } from './config'

/**
 * Veritabanına yazılan Paraşüt anahtarları ve T.C. kimlik numaraları AES-256-GCM ile şifrelenir.
 * Anahtar, PARASUT_CLIENT_SECRET'tan türetilir; secret yenilenirse hesap yeniden bağlanmalıdır.
 */
function key(): Buffer {
  const config = parasutConfig()
  if (!config) throw new Error('Paraşüt anahtarları tanımlı değil')
  return createHash('sha256').update(`poseidon-parasut:${config.clientSecret}`).digest()
}

export function seal(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}

/** Çözülemezse (secret değişmiş, bozuk kayıt) null. */
export function open(sealed: string | null | undefined): string | null {
  if (!sealed) return null
  try {
    const raw = Buffer.from(sealed, 'base64')
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12), { authTagLength: 16 })
    decipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
