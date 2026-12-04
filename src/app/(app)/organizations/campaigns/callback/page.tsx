import { redirect } from 'next/navigation'
import { pageSession } from '@/lib/auth/guards'
import { completeCampaignPayment } from '@/lib/services/campaigns'
import prisma from '@/lib/db/client'
import { AppError } from '@/lib/errors'

export const metadata = { title: 'Campaign payment' }
export const dynamic = 'force-dynamic'

export default async function CampaignCallback({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const session = await pageSession()
  const user = session.user
  const p = await searchParams
  const reference = p.reference ?? p.trxref ?? ''
  try {
    const id = await completeCampaignPayment(reference, user.id)
    const c = await prisma.applicationCampaign.findUniqueOrThrow({ where: { id }, select: { organization: { select: { slug: true } } } })
    redirect(`/organizations/${c.organization.slug}/campaigns/${id}?paid=1`)
  } catch (e) {
    if (e instanceof AppError) redirect(`/organizations?error=${encodeURIComponent(e.message)}`)
    throw e
  }
}
