import type { Metadata } from 'next'
import './globals.css'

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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
