import Link from 'next/link'
import { LoginForm } from '@/components/auth/LoginForm'

export const metadata = { title: 'Sign in' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; reauth?: string }> }) {
  const { callbackUrl, reauth } = await searchParams
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">Welcome back</h1>
      <p className="text-sm text-surface-500 mb-6">Sign in to see your matches and applications.</p>
      {reauth && (
        <p role="status" className="mb-4 text-sm text-success-700 bg-success-50 border border-success-100 rounded-lg px-3 py-2">
          Two-factor sign-in is on. Sign in again with your password and a code from your app.
        </p>
      )}
      <LoginForm redirectTo={callbackUrl ?? '/dashboard'} />
      <div className="mt-5 flex justify-between text-sm">
        <Link href="/auth/forgot-password" className="text-brand-600 hover:underline">Forgot password?</Link>
        <Link href="/auth/register" className="text-brand-600 hover:underline">Create account</Link>
      </div>
    </>
  )
}
