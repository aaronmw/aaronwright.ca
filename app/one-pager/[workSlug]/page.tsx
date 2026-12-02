import { notFound, permanentRedirect } from 'next/navigation'
import {
  findMosaicProject,
  mosaicSearchParams,
  mosaicUrl,
  type MosaicSearchParams,
} from '@/components/mosaic/routing'
import { mosaicProjects } from '@/lib/mosaic'

// Old layout bookmarks enter the same canonical project, retaining unrelated query values.
export default async function LegacyProject({
  params,
  searchParams,
}: {
  params: Promise<{ workSlug: string }>
  searchParams: Promise<MosaicSearchParams>
}) {
  const [{ workSlug }, search] = await Promise.all([params, searchParams])
  const project = findMosaicProject(workSlug, mosaicProjects)
  if (!project) notFound()
  permanentRedirect(mosaicUrl(project, mosaicSearchParams(search)))
}
