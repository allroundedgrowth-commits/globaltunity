import Link from 'next/link'
import { Globe } from 'lucide-react'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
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
    </div>
  )
}
