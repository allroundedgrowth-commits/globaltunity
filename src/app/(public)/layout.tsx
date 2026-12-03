import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { auth } from '@/lib/auth'
import { getProfile } from '@/lib/db/profile'
import { ViewerPrefsProvider } from '@/components/ViewerPrefs'

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  const p = session?.user?.id ? await getProfile(session.user.id) : null
  const prefs = { timeZone: p?.timeZone ?? undefined, locale: p?.locale ?? undefined }

  return (
    <>
      <Navbar labels={messages('nav', await getLocale())} user={session?.user ? { name: session.user.name, email: session.user.email, role: (session.user as any).role } : null} />
      <ViewerPrefsProvider value={prefs}>
      <main>{children}</main>
      </ViewerPrefsProvider>
      <Footer />
    </>
  )
}
