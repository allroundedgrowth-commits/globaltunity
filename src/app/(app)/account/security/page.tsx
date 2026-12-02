import { auth } from '@/lib/auth'
import prisma from '@/lib/db/client'
import { mfaStatus } from '@/lib/services/mfa'
import { SecurityPanel } from '@/components/auth/SecurityPanel'
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm'

export const metadata = { title: 'Sign-in security' }
export const dynamic = 'force-dynamic'

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams
  const session = await auth()
  const userId = session!.user.id
  const [s, u] = await Promise.all([mfaStatus(userId), prisma.user.findUnique({ where: { id: userId }, select: { role: true } })])
  const isAdmin = u?.role === 'ADMIN' || u?.role === 'SUPER_ADMIN'

  return (
    <div className="container-page py-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Sign-in security</h1>
      <p className="text-sm text-surface-500 mb-6">Two-factor sign-in asks for a code from your phone as well as your password.</p>
      {reason === 'admin' && isAdmin && (
        <p role="alert" className="mb-4 rounded-lg border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-surface-800">
          {s.enabled
            ? 'Admin pages need a session started with two-factor sign-in. Sign in again with a code.'
            : 'Admin pages need two-factor sign-in. Set it up below, then sign in again.'}
        </p>
      )}
      <section className="card p-6" aria-label="Two-factor sign-in">
        <SecurityPanel enabled={s.enabled} recoveryCodesLeft={s.recoveryCodesLeft} sessionHasMfa={session!.user.mfa === true} />
      </section>
      <section className="card p-6 mt-6" aria-labelledby="change-password">
        <h2 id="change-password" className="text-lg font-semibold text-surface-900 mb-3">Change password</h2>
        <ChangePasswordForm needsCode={s.enabled} />
      </section>
    </div>
  )
}
