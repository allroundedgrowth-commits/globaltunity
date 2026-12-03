'use client'

import Link from 'next/link'
import { buttonClass } from '@/components/ui/button-styles'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Globe, Menu, X, ChevronDown, User, LogOut, LayoutDashboard, Settings, ClipboardList, Bookmark, ShieldCheck, CreditCard, Building2 } from 'lucide-react'
import { cn } from '@/lib/utils/format'
import { logoutAction } from '@/lib/auth/actions'

interface NavbarProps {
  user?: {
    name?: string | null
    email?: string | null
    role?: string
  } | null
}

export function Navbar({ user }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const pathname = usePathname()

  const navLinks = [
    { href: '/opportunities', label: 'Opportunities' },
    { href: '/opportunities?category=scholarships', label: 'Scholarships' },
    { href: '/opportunities?category=fellowships', label: 'Fellowships' },
    { href: '/opportunities?category=internships', label: 'Internships' },
  ]

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-surface-200">
      <div className="container-page">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-brand-gradient flex items-center justify-center shadow-sm">
              <Globe className="text-white" size={18} />
            </div>
            <span className="font-bold text-lg tracking-tight text-surface-900">
              Globe<span className="text-brand-600">tunity</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'px-3.5 py-2 text-sm font-medium rounded-lg transition-colors',
                  pathname?.startsWith(link.href.split('?')[0]) && !link.href.includes('?')
                    ? 'text-brand-600 bg-brand-50'
                    : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-50 transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-brand-gradient flex items-center justify-center">
                    <span className="text-white text-xs font-semibold">
                      {user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || '?'}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-surface-700 max-w-[120px] truncate">
                    {user.name || user.email}
                  </span>
                  <ChevronDown size={14} className="text-surface-400" />
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl border border-surface-200 shadow-modal z-20 py-1 overflow-hidden">
                      <div className="px-3 py-2 border-b border-surface-100">
                        <p className="text-xs font-medium text-surface-500">Signed in as</p>
                        <p className="text-sm font-semibold text-surface-900 truncate">{user.email}</p>
                      </div>
                      <Link
                        href="/dashboard"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <LayoutDashboard size={15} /> Dashboard
                      </Link>
                      <Link
                        href="/applications"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <ClipboardList size={15} /> My applications
                      </Link>
                      <Link
                        href="/saved"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <Bookmark size={15} /> Saved
                      </Link>
                      <Link
                        href="/profile"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <User size={15} /> My Profile
                      </Link>
                      <Link
                        href="/account/security"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <ShieldCheck size={15} /> Account and security
                      </Link>
                      <Link
                        href="/account/billing"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <CreditCard size={15} /> Plan and billing
                      </Link>
                      <Link
                        href="/organizations"
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <Building2 size={15} /> My organisations
                      </Link>
                      {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                        <Link
                          href="/admin"
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-surface-700 hover:bg-surface-50"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <Settings size={15} /> Admin
                        </Link>
                      )}
                      <div className="border-t border-surface-100 mt-1" />
                      <form action={logoutAction}>
                        <button type="submit" className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-danger-600 hover:bg-danger-50">
                          <LogOut size={15} /> Sign out
                        </button>
                      </form>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <Link href="/auth/login" className={buttonClass({variant: 'ghost', size: 'sm'})}>Sign in</Link>
                <Link href="/auth/register" className={buttonClass({size: 'sm'})}>Get started</Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 rounded-lg hover:bg-surface-100"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-surface-200 bg-white">
          <div className="container-page py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="block px-3 py-2.5 text-sm font-medium text-surface-700 hover:bg-surface-50 rounded-lg"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-surface-100 flex flex-col gap-2">
              {user ? (
                <>
                  <Link href="/dashboard" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>Dashboard</Link>
                  <Link href="/applications" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>My applications</Link>
                  <Link href="/saved" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>Saved</Link>
                  <Link href="/profile" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>My profile</Link>
                  <Link href="/account/security" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>Account and security</Link>
                  <Link href="/account/billing" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>Plan and billing</Link>
                  <Link href="/organizations" className="block px-3 py-2 text-sm text-surface-700" onClick={() => setMobileOpen(false)}>My organisations</Link>
                  <form action={logoutAction}><button type="submit" className="block w-full text-left px-3 py-2 text-sm text-danger-600">Sign out</button></form>
                </>
              ) : (
                <>
                  <Link href="/auth/login" onClick={() => setMobileOpen(false)} className={buttonClass({ variant: 'secondary', size: 'sm' }, 'w-full')}>Sign in</Link>
                  <Link href="/auth/register" onClick={() => setMobileOpen(false)} className={buttonClass({ size: 'sm' }, 'w-full')}>Get started</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}
