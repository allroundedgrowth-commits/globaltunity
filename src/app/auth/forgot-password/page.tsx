import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'
import { forgotPasswordAction } from '@/lib/auth/actions'

export const metadata = { title: 'Reset your password' }

async function forgot(values: Record<string, string>) {
  'use server'
  return forgotPasswordAction({ email: values.email })
}

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">Reset your password</h1>
      <p className="text-sm text-surface-500 mb-6">Enter your email and we will send a reset link.</p>
      <AuthForm
        submitLabel="Send reset link"
        action={forgot}
        fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email' }]}
      />
      <p className="mt-5 text-sm">
        <Link href="/auth/login" className="text-brand-600 hover:underline">Back to sign in</Link>
      </p>
    </>
  )
}
