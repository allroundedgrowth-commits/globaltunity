import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { auth } from '@/lib/auth'

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  return (
    <>
      <Navbar user={session?.user ? { name: session.user.name, email: session.user.email, role: (session.user as any).role } : null} />
      <main>{children}</main>
      <Footer />
    </>
  )
}
