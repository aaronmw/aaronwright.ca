import type { MosaicProject } from './types'

export type MosaicSearchParams = Record<string, string | string[] | undefined>
const viewerParameters = ['project', 'slide', 'modal', 'zoom']

export function canonicalMosaicSlug(slug: string) {
  return slug === 'nextphrase-dot-app' ? 'nextphrase' : slug
}

export function findMosaicProject(slug: string, projects: MosaicProject[]) {
  return projects.find(
    project => canonicalMosaicSlug(project.slug) === canonicalMosaicSlug(slug),
  )
}

export function readMosaicLocation(
  pathname: string,
  projects: MosaicProject[],
) {
  const match = /^\/work\/([^/]+)\/?$/.exec(pathname)
  if (!match) return null
  let slug: string
  try {
    slug = decodeURIComponent(match[1])
  } catch {
    return null
  }
  const project = findMosaicProject(slug, projects)
  return project?.media.length && !project.about ? { project, index: 0 } : null
}

export function mosaicSearchParams(search: MosaicSearchParams) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined) continue
    for (const item of Array.isArray(value) ? value : [value])
      params.append(key, item)
  }
  return params
}

export function hasViewerParameters(search: MosaicSearchParams) {
  return viewerParameters.some(key => search[key] !== undefined)
}

export function cleanMosaicSearchParams(search: string | URLSearchParams) {
  const params = new URLSearchParams(search)
  for (const key of viewerParameters) params.delete(key)
  return params
}

export function mosaicUrl(
  project?: MosaicProject,
  search: string | URLSearchParams = '',
) {
  const params = cleanMosaicSearchParams(search)
  const path =
    project && !project.about
      ? `/work/${encodeURIComponent(canonicalMosaicSlug(project.slug))}`
      : '/'
  const query = params.toString()
  return `${path}${query ? `?${query}` : ''}${project?.about ? '#about' : ''}`
}

/** A visit from the homepage owns one history entry, however many projects
 * are viewed in it. A direct link has no homepage entry to pop on close. */
export function writeMosaicLocation(project: MosaicProject, action: 'open' | 'switch') {
  const { history, location } = window
  const url = mosaicUrl(project, location.search)
  if (action === 'open') history.pushState({ ...history.state, mosaicViewer: '/work' }, '', url)
  else history.replaceState(history.state, '', url)
  document.title = project.pageTitle ?? project.title
}

export function legacyMosaicRedirectUrl(
  search: MosaicSearchParams,
  projects: MosaicProject[],
) {
  const params = mosaicSearchParams(search)
  const requested = params.get('project')
  const project = requested ? findMosaicProject(requested, projects) : undefined
  if (requested && !project) return null
  return mosaicUrl(project, params)
}
