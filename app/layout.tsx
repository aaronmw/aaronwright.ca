import '@/styles/globals.css'
import '@fortawesome/fontawesome-svg-core/styles.css'
import { DisplayModeScript } from '@/components/DisplayModeScript'
import { FaviconSync } from '@/components/FaviconSync'
import { config } from '@fortawesome/fontawesome-svg-core'
import type { Metadata, Viewport } from 'next'
import { HOME_SEO, SITE_URL } from '@/lib/siteMetadata'
import { portfolioPaletteStyle } from '@/lib/portfolioPalette'
import { portfolioTokenStyle } from '@/lib/portfolioTokens'

config.autoAddCss = false

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...HOME_SEO,
  icons: {
    icon: { url: '/favicon.svg', type: 'image/svg+xml' },
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: '#ffffff',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      style={{ ...portfolioPaletteStyle, ...portfolioTokenStyle }}
      suppressHydrationWarning
    >
      <head>
        <DisplayModeScript />
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Ubuntu+Sans:ital,wght@0,100..800;1,100..800&display=swap"
        />
      </head>
      <body>
        {children}
        <FaviconSync />
        {/* Icon slots reserve their size. Let the intro paint while the kit
            resolves its nested stylesheets, even before hydration. */}
        <link
          rel="stylesheet"
          href="https://kit.fontawesome.com/44d855bf5c.css"
          crossOrigin="anonymous"
        />
      </body>
    </html>
  )
}
