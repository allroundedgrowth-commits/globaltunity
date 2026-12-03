import Link from 'next/link'
import { Globe } from 'lucide-react'

export function Footer() {
  const year = new Date().getFullYear()

  const links = {
    Platform: [
      { href: '/opportunities', label: 'Browse Opportunities' },
      { href: '/opportunities?category=scholarships', label: 'Scholarships' },
      { href: '/opportunities?category=fellowships', label: 'Fellowships' },
      { href: '/opportunities?category=internships', label: 'Internships' },
      { href: '/opportunities?isFullyFunded=true', label: 'Fully Funded' },
    ],
    Account: [
      { href: '/auth/register', label: 'Create an account' },
      { href: '/auth/login', label: 'Sign in' },
      { href: '/dashboard', label: 'Dashboard' },
      { href: '/submit', label: 'Submit an opportunity' },
      { href: '/pricing', label: 'Pricing' },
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
              Connecting ambitious people worldwide with scholarships, fellowships, grants, 
              internships, and opportunities that match their goals.
            </p>
            <p className="text-xs font-medium text-surface-300 mb-3">
              Your World. Your Opportunities.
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

        <div className="border-t border-surface-800 mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs">
            © {year} Globetunity. All rights reserved.
          </p>
          <p className="text-xs">
            Built for{' '}
            <span className="text-brand-400 font-medium">Kiroween 2026</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
