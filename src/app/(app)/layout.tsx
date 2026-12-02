import { redirect } from 'next/navigation'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { auth } from '@/lib/auth'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  return (
    <>
      <Navbar user={{ name: session.user.name, email: session.user.email, role: session.user.role }} />
      <main className="min-h-[70vh] bg-surface-50">{children}</main>
      <Footer />
    </>
  )
}
