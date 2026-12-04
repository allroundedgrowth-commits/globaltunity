'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function AdminNav({ links }: { links: [string, string][] }) {
  const pathname = usePathname()
  return (
    <nav className="container-page flex gap-1 overflow-x-auto pb-2" aria-label="Admin">
      {links.map(([href, label]) => {
        const current = href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
        return <Link key={href} href={href} aria-current={current ? 'page' : undefined} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${current ? 'bg-brand-600 text-white' : 'text-surface-300 hover:bg-surface-800 hover:text-white'}`}>{label}</Link>
      })}
    </nav>
  )
}
