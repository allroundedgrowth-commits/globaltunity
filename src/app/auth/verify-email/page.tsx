import { VerifyEmailForm } from '@/components/auth/VerifyEmailForm'

export const metadata = { title: 'Confirm your email' }

// The link only opens this page; confirming takes a click, so mail scanners that open links don't use it up.
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  return (
    <>
      <h1 className="text-xl font-bold text-surface-900 mb-1">Confirm your email</h1>
      <p className="text-sm text-surface-500 mb-6">Confirming lets Globetunity send you deadline reminders.</p>
      <VerifyEmailForm token={token ?? ''} />
    </>
  )
}
