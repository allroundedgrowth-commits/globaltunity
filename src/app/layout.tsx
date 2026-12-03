import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { getLocale } from '@/lib/locale'
import { CookieConsent } from '@/components/CookieConsent'
import { PwaRegister } from '@/components/PwaRegister'

// Self-hosted at build time: no request to Google from users' browsers.
const inter = Inter({ subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-sans' })

export const metadata: Metadata = {
  title: {
    default: 'Globetunity — Your World. Your Opportunities.',
    template: '%s | Globetunity',
  },
  description:
    'Discover scholarships, fellowships, grants, internships and global opportunities matched to your profile. AI-powered eligibility intelligence for ambitious people worldwide.',
  keywords: [
    'scholarships', 'fellowships', 'grants', 'internships', 'global opportunities',
    'study abroad', 'research grants', 'fully funded', 'international students',
  ],
  authors: [{ name: 'Globetunity' }],
  creator: 'Globetunity',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: process.env.NEXT_PUBLIC_APP_URL,
    title: 'Globetunity — Your World. Your Opportunities.',
    description: 'Discover and apply for global opportunities matched to your ambitions.',
    siteName: 'Globetunity',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Globetunity — Your World. Your Opportunities.',
    description: 'Discover and apply for global opportunities matched to your ambitions.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await getLocale()
  return (
    <html lang={locale} className={inter.variable} suppressHydrationWarning>
      <body>{children}<PwaRegister /><CookieConsent /></body>
    </html>
  )
}
