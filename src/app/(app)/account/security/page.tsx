import { pageSession } from '@/lib/auth/guards'
import prisma from '@/lib/db/client'
import { mfaStatus } from '@/lib/services/mfa'
import { SecurityPanel } from '@/components/auth/SecurityPanel'
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm'
import { RemindersToggle, SignOutEverywhere } from '@/components/auth/AccountControls'
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailForm'

export const metadata = { title: 'Account and security' }
export const dynamic = 'force-dynamic'

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams
  const session = await pageSession()
  const userId = session.user.id
  const [s, u] = await Promise.all([
    mfaStatus(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true, email: true, emailVerified: true, password: true, profile: { select: { emailReminders: true } } } }),
  ])
  const isAdmin = u?.role === 'ADMIN' || u?.role === 'SUPER_ADMIN'
  const hasPassword = !!u?.password

  return (
    <div className="container-page py-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Account and security</h1>
      <p className="text-sm text-surface-500 mb-6">Sign-in, password and email settings.</p>
      {u && !u.emailVerified && <div className="mb-6"><VerifyEmailBanner email={u.email} /></div>}
      {reason === 'admin' && isAdmin && (
        <p role="alert" className="mb-4 rounded-lg border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-surface-800">
          {s.enabled
            ? 'Admin pages need a session started with two-factor sign-in. Sign in again with a code.'
            : 'Admin pages need two-factor sign-in. Set it up below, then sign in again.'}
        </p>
      )}
      <section className="card p-6" aria-labelledby="two-factor">
        <h2 id="two-factor" className="text-lg font-semibold text-surface-900 mb-3">Two-factor sign-in</h2>
        <p className="text-sm text-surface-500 mb-4">Asks for a code from your phone as well as your password.</p>
        {hasPassword
          ? <SecurityPanel enabled={s.enabled} recoveryCodesLeft={s.recoveryCodesLeft} sessionHasMfa={session.user.mfa === true} />
          : <p className="text-sm text-surface-700">You sign in with Google, which has its own two-step verification. To use a password and code here instead, set a password with &ldquo;Forgot password&rdquo; on the sign-in page.</p>}
      </section>
      <section className="card p-6 mt-6" aria-labelledby="change-password">
        <h2 id="change-password" className="text-lg font-semibold text-surface-900 mb-3">Change password</h2>
        {hasPassword
          ? <ChangePasswordForm needsCode={s.enabled} />
          : <p className="text-sm text-surface-700">You sign in with Google, so there is no password to change. To add one, use &ldquo;Forgot password&rdquo; on the sign-in page.</p>}
      </section>
      <section className="card p-6 mt-6" aria-labelledby="reminders">
        <h2 id="reminders" className="text-lg font-semibold text-surface-900 mb-3">Deadline reminders</h2>
        <RemindersToggle initial={u?.profile?.emailReminders ?? true} verified={!!u?.emailVerified} />
      </section>
      <section className="card p-6 mt-6" aria-labelledby="sessions">
        <h2 id="sessions" className="text-lg font-semibold text-surface-900 mb-3">Signed-in devices</h2>
        <SignOutEverywhere />
      </section>
    </div>
  )
}
