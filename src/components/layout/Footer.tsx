import Link from 'next/link'
import { Globe } from 'lucide-react'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { LanguageSwitcher } from './LanguageSwitcher'

export async function Footer() {
  const year = new Date().getFullYear()
  const locale = await getLocale()
  const f = messages('footer', locale)
  const n = messages('nav', locale)

  const links = {
    [f.platform]: [
      { href: '/opportunities', label: f.browse },
      { href: '/opportunities?category=scholarships', label: n.scholarships },
      { href: '/opportunities?category=fellowships', label: n.fellowships },
      { href: '/opportunities?category=internships', label: n.internships },
      { href: '/opportunities?isFullyFunded=true', label: f.fullyFunded },
    ],
    [f.account]: [
      { href: '/auth/register', label: f.createAccount },
      { href: '/auth/login', label: n.signIn },
      { href: '/dashboard', label: n.dashboard },
      { href: '/submit', label: f.submit },
      { href: '/pricing', label: f.pricing },
    ],
  }

  return (
    <footer className="bg-surface-950 text-surface-300">
      <div className="container-page py-16">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-brand-gradient flex items-center justify-center">
                <Globe className="text-white" size={18} />
              </div>
              <span className="font-bold text-lg text-white">
                Globe<span className="text-brand-400">tunity</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed mb-5 max-w-xs">
              {f.tagline}
            </p>
            <p className="text-xs font-medium text-surface-300 mb-3">
              {f.slogan}
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(links).map(([heading, items]) => (
            <div key={heading}>
              <h3 className="text-xs font-semibold text-white uppercase tracking-widest mb-4">
                {heading}
              </h3>
              <ul className="space-y-2.5">
                {items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm hover:text-white transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {locale !== 'en' && <p className="mt-10 text-xs text-surface-400" lang={locale}>{f.draftNote}</p>}
        <div className="border-t border-surface-800 mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <LanguageSwitcher locale={locale} label={f.language} />
          <p className="text-xs">
            © {year} Globetunity. {f.rights}
          </p>
          <p className="text-xs">
            {f.builtFor}{' '}
            <span className="text-brand-400 font-medium">Kiroween 2026</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
