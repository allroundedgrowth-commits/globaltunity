import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'
import { loginAction } from '@/lib/auth/actions'

export const metadata = { title: 'Sign in' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams
  const redirectTo = callbackUrl ?? '/dashboard'

  async function login(values: Record<string, string>) {
    'use server'
    return loginAction({ email: values.email, password: values.password }, redirectTo)
  }

  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">Welcome back</h1>
      <p className="text-sm text-surface-500 mb-6">Sign in to see your matches and applications.</p>
      <AuthForm
        submitLabel="Sign in"
        action={login}
        fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
        ]}
      />
      <div className="mt-5 flex justify-between text-sm">
        <Link href="/auth/forgot-password" className="text-brand-600 hover:underline">Forgot password?</Link>
        <Link href="/auth/register" className="text-brand-600 hover:underline">Create account</Link>
      </div>
    </>
  )
}
