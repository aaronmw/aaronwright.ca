'use client'

import { useEffect } from 'react'
import { currentDisplayMode, subscribeDisplayMode } from '@/lib/displayMode'
import { portfolioSurfaceColors } from '@/lib/portfolioPalette'
import { faviconDataUrl } from '@/lib/favicon'

function setFavicon(href: string) {
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')
  if (links.length === 0) {
    const link = document.createElement('link')
    link.rel = 'icon'
    link.href = href
    document.head.appendChild(link)
    return
  }
  for (const link of Array.from(links)) {
    if (link.href !== href) {
      link.href = href
    }
  }
}

export function FaviconSync() {
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      const mode = currentDisplayMode()
      const resolved =
        mode === 'system' ? (system.matches ? 'dark' : 'light') : mode
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"]',
      )
      if (meta) meta.content = portfolioSurfaceColors[resolved]
      setFavicon(faviconDataUrl(resolved))
    }
    const observer = new MutationObserver(update)
    // Production metadata can arrive after hydration or route navigation.
    observer.observe(document.head, { childList: true })

    const unsubscribe = subscribeDisplayMode(update)
    system.addEventListener('change', update)
    update()

    return () => {
      unsubscribe()
      system.removeEventListener('change', update)
      observer.disconnect()
    }
  }, [])

  return null
}
