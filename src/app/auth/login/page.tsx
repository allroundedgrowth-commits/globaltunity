import Link from 'next/link'
import { LoginForm } from '@/components/auth/LoginForm'
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton'
import { googleEnabled } from '@/lib/auth'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

export const metadata = { title: 'Sign in' }

const NOTICES: Record<string, string> = {
  reauth: 'Two-factor sign-in is on. Sign in again with your password and a code from your app.',
  changed: 'Password changed. You have been signed out on every device. Sign in with your new password.',
  signedout: 'You have been signed out on every device.',
}
const ERRORS: Record<string, string> = {
  'google-unverified': 'Google did not confirm that email address, so we could not sign you in with it.',
  'use-password': 'This account uses two-factor sign-in. Sign in with your password and a code instead of Google.',
  OAuthAccountNotLinked: 'Sign in with your password, then try Google again.',
  AccessDenied: 'Sign-in with Google was cancelled or refused.',
  Configuration: 'Sign-in is not available right now. Try again later.',
}

type Params = { callbackUrl?: string; reauth?: string; changed?: string; signedout?: string; error?: string }

export default async function LoginPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams
  const notice = (['reauth', 'changed', 'signedout'] as const).find((k) => p[k])
  const error = p.error ? ERRORS[p.error] ?? 'Sign-in failed. Try again.' : null
  const redirectTo = p.callbackUrl ?? '/dashboard'
  const locale = await getLocale()
  const a = messages('auth', locale)
  const n = messages('nav', locale)
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">{a.welcome}</h1>
      <p className="text-sm text-surface-500 mb-6">{a.loginIntro}</p>
      {notice && (
        <p role="status" className="mb-4 text-sm text-success-700 bg-success-50 border border-success-100 rounded-lg px-3 py-2">{NOTICES[notice]}</p>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-danger-600 bg-danger-50 border border-danger-100 rounded-lg px-3 py-2">{error}</p>
      )}
      {googleEnabled() && (
        <>
          <GoogleButton redirectTo={redirectTo} label={a.google} />
          <OrDivider label={a.or} />
        </>
      )}
      <LoginForm redirectTo={redirectTo} labels={{ email: a.email, password: a.password, code: a.code, codeHint: a.codeHint, signIn: n.signIn, verifyAndSignIn: a.verifyAndSignIn }} />
      <div className="mt-5 flex justify-between text-sm">
        <Link href="/auth/forgot-password" className="text-brand-600 hover:underline">{a.forgot}</Link>
        <Link href="/auth/register" className="text-brand-600 hover:underline">{a.createAccount}</Link>
      </div>
    </>
  )
}
