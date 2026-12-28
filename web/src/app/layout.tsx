import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '@fontsource/red-hat-display/500.css'
import '@fontsource/red-hat-display/700.css'
import '@fontsource/red-hat-display/800.css'
import '@fontsource/red-hat-display/900.css'
import './globals.css'
import NoZoom from '@/components/NoZoom'
import PwaSetup from '@/components/PwaSetup'
import { EARLY_INSTALL } from '@/lib/early'
import { SessionProvider } from '@/lib/session'

const text = 'Join a savings circle, pay the same amount as everyone else, and collect the full payout when it is your turn.'
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL

// The picture for WhatsApp previews is opengraph-image.jpg in this folder
export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'),
  title: { default: 'Zeus Ajor', template: '%s, Zeus Ajor' },
  description: text,
  openGraph: { siteName: 'Zeus Ajor', type: 'website', title: 'Zeus Ajor: your place in the circle is open', description: text },
  appleWebApp: { capable: true, title: 'Zeus Ajor', statusBarStyle: 'black-translucent' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover', themeColor: '#04260f' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        {/* Chrome can offer to install before the page is ready, so keep that offer */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_INSTALL }} />
        <NoZoom /><PwaSetup /><SessionProvider>{children}</SessionProvider></body>
    </html>
  )
}
