import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'
import { loginAction, registerAction } from '@/lib/auth/actions'
import { googleEnabled } from '@/lib/auth'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton'

export const metadata = { title: 'Create your account' }

async function register(values: Record<string, string>) {
  'use server'
  const res = await registerAction(values)
  if (!res.ok) return res
  // Sign in and send the new user straight to onboarding (redirect is thrown).
  return loginAction({ email: values.email, password: values.password }, '/onboarding/1')
}

export default async function RegisterPage() {
  const locale = await getLocale()
  const a = messages('auth', locale)
  const n = messages('nav', locale)
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">{a.registerTitle}</h1>
      <p className="text-sm text-surface-500 mb-6">{a.registerIntro}</p>
      {googleEnabled() && (
        <>
          <GoogleButton redirectTo="/onboarding/1" label={a.googleSignup} />
          <OrDivider label={a.or} />
        </>
      )}
      <AuthForm
        submitLabel={a.createAccount}
        action={register}
        fields={[
          { name: 'name', label: a.fullName, autoComplete: 'name' },
          { name: 'email', label: a.email, type: 'email', autoComplete: 'email' },
          { name: 'password', label: a.password, type: 'password', autoComplete: 'new-password', hint: a.passwordHint },
        ]}
      />
      <p className="mt-5 text-sm text-surface-500">
        {a.already} <Link href="/auth/login" className="text-brand-600 hover:underline">{n.signIn}</Link>
      </p>
    </>
  )
}
