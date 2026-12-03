import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { redirect } from 'next/navigation'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { auth } from '@/lib/auth'
import { getProfile } from '@/lib/db/profile'
import { ViewerPrefsProvider } from '@/components/ViewerPrefs'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const p = session?.user?.id ? await getProfile(session.user.id) : null
  const prefs = { timeZone: p?.timeZone ?? undefined, locale: p?.locale ?? undefined }

  return (
    <>
      <Navbar labels={messages('nav', await getLocale())} user={{ name: session.user.name, email: session.user.email, role: session.user.role }} />
      <ViewerPrefsProvider value={prefs}>
      <main className="min-h-[70vh] bg-surface-50">{children}</main>
      </ViewerPrefsProvider>
      <Footer />
    </>
  )
}
