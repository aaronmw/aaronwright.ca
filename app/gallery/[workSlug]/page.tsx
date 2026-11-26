import { notFound, permanentRedirect } from 'next/navigation'
import {
  canonicalMosaicSlug,
  findMosaicProject,
  hasViewerParameters,
  mosaicSearchParams,
  mosaicUrl,
  type MosaicSearchParams,
} from '@/components/mosaic/routing'
import { mosaicProjects } from '@/lib/mosaic'
import { getPortfolioMetadata } from '@/lib/seo'

type Props = {
  params: Promise<{ workSlug: string }>
  searchParams: Promise<MosaicSearchParams>
}

export async function generateMetadata({ params }: Props) {
  const { workSlug } = await params
  const metadata = getPortfolioMetadata(`/work/${encodeURIComponent(workSlug)}`)
  if (!metadata) notFound()
  return { ...metadata, robots: { index: false, follow: false } }
}

export default async function GalleryProjectPage({
  params,
  searchParams,
}: Props) {
  const [{ workSlug }, search] = await Promise.all([params, searchParams])
  const project = findMosaicProject(workSlug, mosaicProjects)
  if (!project) notFound()
  if (
    workSlug !== canonicalMosaicSlug(project.slug) ||
    hasViewerParameters(search)
  )
    permanentRedirect(
      mosaicUrl('/gallery', project, mosaicSearchParams(search)),
    )
  return null
}
