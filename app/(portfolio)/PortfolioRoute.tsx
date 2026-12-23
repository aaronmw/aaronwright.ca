'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { hasViewerParameters } from '@/components/mosaic/routing'

// The shared layout preserves the original card and focus across Back and
// Forward. Leave error pages and legacy redirects to the route below it.
export function PortfolioRoute({
  paths,
  children,
}: {
  paths: string[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const search = useSearchParams()
  if (!paths.includes(pathname) || hasViewerParameters(Object.fromEntries(search))) return null
  return children
}
