import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'
import { loginAction, registerAction } from '@/lib/auth/actions'
import { googleEnabled } from '@/lib/auth'
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton'

export const metadata = { title: 'Create your account' }

async function register(values: Record<string, string>) {
  'use server'
  const res = await registerAction(values)
  if (!res.ok) return res
  // Sign in and send the new user straight to onboarding (redirect is thrown).
  return loginAction({ email: values.email, password: values.password }, '/onboarding/1')
}

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">Create your account</h1>
      <p className="text-sm text-surface-500 mb-6">Free. Takes a minute. Tell us about yourself afterwards, one short step at a time.</p>
      {googleEnabled() && (
        <>
          <GoogleButton redirectTo="/onboarding/1" label="Sign up with Google" />
          <OrDivider />
        </>
      )}
      <AuthForm
        submitLabel="Create account"
        action={register}
        fields={[
          { name: 'name', label: 'Full name', autoComplete: 'name' },
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters' },
        ]}
      />
      <p className="mt-5 text-sm text-surface-500">
        Already registered? <Link href="/auth/login" className="text-brand-600 hover:underline">Sign in</Link>
      </p>
    </>
  )
}
