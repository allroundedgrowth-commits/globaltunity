// AES-256-GCM sealing for secrets stored in the database (spec 13 R3.6).
// Format: v1.<iv>.<ciphertext>.<tag>, all base64url. The key is derived from AUTH_SECRET,
// so rotating AUTH_SECRET makes stored TOTP secrets unreadable: users would need to re-enrol.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const keyFrom = (secret: string) => createHash('sha256').update(`globetunity:totp:${secret}`).digest()
const b64 = (b: Buffer) => b.toString('base64url')

export function sealSecret(plain: string, authSecret: string): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', keyFrom(authSecret), iv)
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()])
  return ['v1', b64(iv), b64(data), b64(c.getAuthTag())].join('.')
}

export function openSecret(sealed: string, authSecret: string): string {
  const [v, iv, data, tag] = sealed.split('.')
  if (v !== 'v1' || !iv || !data || !tag) throw new Error('Unknown secret format')
  const d = createDecipheriv('aes-256-gcm', keyFrom(authSecret), Buffer.from(iv, 'base64url'))
  d.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([d.update(Buffer.from(data, 'base64url')), d.final()]).toString('utf8')
}
