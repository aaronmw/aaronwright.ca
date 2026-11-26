import { notFound, permanentRedirect } from 'next/navigation'
import {
  hasViewerParameters,
  legacyMosaicRedirectUrl,
  type MosaicSearchParams,
} from '@/components/mosaic/routing'
import { mosaicProjects as allProjects } from '@/lib/mosaic'
import { onePagerProjects } from '@/components/one-pager/projects'
import { getPortfolioMetadata } from '@/lib/seo'

const mosaicProjects = onePagerProjects(allProjects)

export const metadata = {
  ...getPortfolioMetadata('/work'),
  robots: { index: false, follow: false },
}

export default async function OnePagerPage({
  searchParams,
}: {
  searchParams: Promise<MosaicSearchParams>
}) {
  const search = await searchParams
  if (hasViewerParameters(search)) {
    const target = legacyMosaicRedirectUrl(search, mosaicProjects, '/one-pager')
    if (!target) notFound()
    permanentRedirect(target)
  }
  return null
}
