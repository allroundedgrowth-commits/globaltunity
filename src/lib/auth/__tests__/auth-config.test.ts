import { describe, expect, it } from 'vitest'
import { authConfig } from '../auth.config'

const authorized = authConfig.callbacks.authorized!
const check = (pathname: string, user?: { role: 'USER' | 'ADMIN' | 'SUPER_ADMIN'; mfa: boolean }) =>
  authorized({
    auth: user ? { user } : null,
    request: { nextUrl: new URL(`https://globetunity.test${pathname}`) },
  } as never)

describe('edge authorization', () => {
  it('lets a signed-in user reach the database-backed admin layout even when the JWT role is stale', () => {
    expect(check('/admin', { role: 'USER', mfa: false })).toBe(true)
    expect(check('/admin/opportunities', { role: 'USER', mfa: false })).toBe(true)
  })

  it('still requires authentication for admin pages', () => {
    expect(check('/admin')).toBe(false)
  })

  it('keeps future admin API routes fail-closed at the edge', () => {
    expect(check('/api/admin/example', { role: 'USER', mfa: true })).toBe(false)
    expect(check('/api/admin/example', { role: 'ADMIN', mfa: false })).toBe(false)
    expect(check('/api/admin/example', { role: 'SUPER_ADMIN', mfa: true })).toBe(true)
  })
})
