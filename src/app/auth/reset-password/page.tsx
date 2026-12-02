import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'
import { resetPasswordAction } from '@/lib/auth/actions'

export const metadata = { title: 'Choose a new password' }

async function reset(values: Record<string, string>) {
  'use server'
  return resetPasswordAction({ token: values.token, password: values.password })
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  if (!token) {
    return (
      <>
        <h1 className="text-xl font-bold text-surface-900 mb-2">Link missing</h1>
        <p className="text-sm text-surface-600">
          Open the link from your reset email, or <Link href="/auth/forgot-password" className="text-brand-600 hover:underline">request a new one</Link>.
        </p>
      </>
    )
  }
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-6">Choose a new password</h1>
      <AuthForm
        submitLabel="Update password"
        action={reset}
        hidden={{ token }}
        fields={[{ name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' }]}
      />
      <p className="mt-5 text-sm">
        <Link href="/auth/login" className="text-brand-600 hover:underline">Go to sign in</Link>
      </p>
    </>
  )
}
