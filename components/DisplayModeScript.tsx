'use client'

import { displayModeBootstrap } from '@/lib/displayMode'

export function DisplayModeScript() {
  return (
    <script
      // Only the initial document needs to restore the theme before paint.
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: displayModeBootstrap }}
    />
  )
}
