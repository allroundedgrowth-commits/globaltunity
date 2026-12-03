import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Globe } from 'lucide-react'
import { auth } from '@/lib/auth'
import prisma from '@/lib/db/client'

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
      <header className="bg-surface-900 text-white">
        <div className="container-page flex items-center justify-between h-14">
          <Link href="/admin" className="flex items-center gap-2 font-semibold"><Globe size={18} aria-hidden /> Globetunity admin</Link>
          <div className="flex items-center gap-4 text-sm text-surface-300">
            <span>{u.email} · {u.role}</span>
            <Link href="/dashboard" className="hover:text-white">Back to site</Link>
          </div>
        </div>
        <nav className="container-page flex gap-1 overflow-x-auto pb-2" aria-label="Admin">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="px-3 py-1.5 rounded-md text-sm text-surface-300 hover:bg-surface-800 hover:text-white whitespace-nowrap">{label}</Link>
          ))}
        </nav>
      </header>
      <main className="container-page py-8">{children}</main>
    </div>
  )
}
