import type { NextConfig } from 'next'

const isProd = process.env.NODE_ENV === 'production'

// Next needs inline scripts for hydration; everything else is same-origin only.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: https://images.pexels.com",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  // Google sign-in and Paystack checkout redirect the form submission to their own pages.
  "form-action 'self' https://accounts.google.com https://checkout.paystack.com https://paystack.com",
  "object-src 'none'",
].join('; ')

const nextConfig: NextConfig = {
  images: { remotePatterns: [{ protocol: 'https', hostname: 'images.pexels.com' }] },
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
      ],
    }]
  },
}

export default nextConfig
