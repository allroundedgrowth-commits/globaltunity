'use server'

import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { rateLimit } from '@/lib/rate-limit'
import { manageLink, startCheckout } from '@/lib/services/billing'

async function go(scope: string, fn: (userId: string) => Promise<string>) {
  const user = await requireUser()
  if (!(await rateLimit(`billing:${scope}:${user.id}`, 10, 60 * 60 * 1000)).ok) redirect('/account/billing?error=rate')
  let url: string
  try {
    url = await fn(user.id)
  } catch (e) {
    if (e instanceof AppError) redirect(`/account/billing?error=${encodeURIComponent(e.message)}`)
    throw e
  }
  redirect(url)
}

export async function upgradeAction() {
  await go('checkout', startCheckout)
}

export async function manageSubscriptionAction() {
  await go('manage', manageLink)
}
