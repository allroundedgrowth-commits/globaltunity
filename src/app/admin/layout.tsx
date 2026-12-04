import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Globe } from 'lucide-react'
import { auth } from '@/lib/auth'
import prisma from '@/lib/db/client'
import { AdminNav } from '@/components/admin/AdminNav'

export const dynamic = 'force-dynamic'

// Second gate after middleware: checks the role in the database, not just the session token.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/auth/login?callbackUrl=/admin')
  const u = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, email: true, totpEnabledAt: true } })
  if (!u || (u.role !== 'ADMIN' && u.role !== 'SUPER_ADMIN')) redirect('/dashboard')
  if (!u.totpEnabledAt || !session.user.mfa) redirect('/account/security?reason=admin')

  const links: [string, string][] = [
    ['/admin', 'Curation desk'], ['/admin/opportunities', 'Opportunities'], ['/admin/reports', 'Reports'], ['/admin/submissions', 'Submissions'], ['/admin/organizations', 'Organisations'], ['/admin/feeds', 'Feeds'],
    ['/admin/duplicates', 'Duplicates'], ['/admin/categories', 'Categories'],
    ...(u.role === 'SUPER_ADMIN' ? ([['/admin/users', 'Users and roles']] as [string, string][]) : []),
  ]

  return (
    <div className="min-h-screen bg-surface-50">
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-brand-700 focus:shadow-lg">Skip to admin content</a>
      <header className="bg-surface-900 text-white">
        <div className="container-page flex min-h-14 flex-wrap items-center justify-between gap-2 py-2">
          <Link href="/admin" className="flex items-center gap-2 font-semibold"><Globe size={18} aria-hidden /> Globetunity admin</Link>
          <div className="flex min-w-0 items-center gap-3 text-sm text-surface-300">
            <span className="hidden max-w-64 truncate sm:inline">{u.email} · {u.role}</span>
            <Link href="/dashboard" className="whitespace-nowrap hover:text-white">Back to site</Link>
          </div>
        </div>
        <AdminNav links={links} />
      </header>
      <main id="admin-content" tabIndex={-1} className="container-page py-8">{children}</main>
    </div>
  )
}
