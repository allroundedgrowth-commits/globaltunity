import { signIn } from '@/lib/auth'
import { buttonClass } from '@/components/ui/button-styles'

/** Rendered only when Google sign-in is configured (see googleEnabled). */
export function GoogleButton({ redirectTo = '/dashboard', label = 'Continue with Google' }: { redirectTo?: string; label?: string }) {
  const safe = redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/dashboard'
  return (
    <form
      action={async () => {
        'use server'
        await signIn('google', { redirectTo: safe })
      }}
    >
      <button type="submit" className={buttonClass({ variant: 'secondary' }, 'w-full')}>
        <svg aria-hidden viewBox="0 0 24 24" width="16" height="16">
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
        </svg>
        {label}
      </button>
    </form>
  )
}

export function OrDivider({ label = 'or' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 my-5 text-xs text-surface-500" aria-hidden>
      <span className="h-px flex-1 bg-surface-200" />{label}<span className="h-px flex-1 bg-surface-200" />
    </div>
  )
}
