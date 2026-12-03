import Link from 'next/link'
import { Globe } from 'lucide-react'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  const f = messages('footer', locale)
  return (
    <div className="min-h-screen bg-surface-50 flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <span className="w-9 h-9 rounded-lg bg-brand-gradient flex items-center justify-center">
          <Globe className="text-white" size={20} aria-hidden />
        </span>
        <span className="font-bold text-xl text-surface-900">
          Globe<span className="text-brand-600">tunity</span>
        </span>
      </Link>
      <main className="card w-full max-w-md p-6 sm:p-8">{children}</main>
      <div className="mt-6 flex flex-col items-center gap-2">
        <LanguageSwitcher locale={locale} label={f.language} light />
        {locale !== 'en' && <p className="max-w-md text-center text-xs text-surface-500" lang={locale}>{f.draftNote}</p>}
      </div>
    </div>
  )
}
