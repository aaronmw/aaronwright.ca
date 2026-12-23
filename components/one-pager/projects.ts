import type { MosaicProject } from '../mosaic/types'
import { galleryProject } from '../gallery/projects'
import { applyMediaChanges, publishedMedia, resolveIdOrder } from './publishedMedia'
import { applyProjectPalette } from './projectPalette'

export const onePagerGroups = [
  {
    id: 'product-redesigns',
    title: 'Product Redesigns',
    projects: ['freshbooks', 'loopio'],
  },
  {
    id: 'apps-tools',
    title: 'Apps & Tools',
    projects: [
      'aarons-toolbox',
      'nextphrase-dot-app',
      'radio-app',
      'gift-exchanges',
    ],
  },
  {
    id: 'websites',
    title: 'Websites',
    projects: ['cycles-dot-money', 'informal-systems', 'age-dot-fund'],
  },
] as const

export type OnePagerGroup = {
  id: (typeof onePagerGroups)[number]['id']
  title: string
  projects: readonly string[]
}
export type ProjectOrder = Partial<Record<OnePagerGroup['id'], string[]>>

export function normalizeProjectOrder(input: unknown): ProjectOrder {
  const result: ProjectOrder = {}
  if (!input || typeof input !== 'object') return result
  for (const group of onePagerGroups) {
    const saved = (input as Record<string, unknown>)[group.id]
    if (!Array.isArray(saved) || !saved.every(id => typeof id === 'string')) continue
    const ids = resolveIdOrder(group.projects, saved)
    if (ids.some((id, i) => id !== group.projects[i])) result[group.id] = ids
  }
  return result
}

export function orderedProjects(projects: MosaicProject[], groups: readonly OnePagerGroup[]) {
  const byId = new Map(projects.map(project => [project.id, project]))
  return groups.flatMap(group => group.projects.map(id => {
    const project = byId.get(id)
    if (!project) throw new Error(`Missing one-pager project: ${id}`)
    return project
  }))
}

/** Authored order is independent of the Gallery shelf; media stays shared. */
export function onePagerProjects(projects: MosaicProject[], media = publishedMedia) {
  const ordered = orderedProjects(projects, onePagerGroups)
    .map(project => applyProjectPalette(galleryProject(project)))
  return applyMediaChanges(ordered, media)
}

export function positionOnePagerProject(
  project: MosaicProject,
  root: HTMLElement,
  behavior: ScrollBehavior = 'instant',
) {
  const card = Array.from(
    root.querySelectorAll<HTMLElement>('[data-mosaic-project]'),
  ).find(card => card.dataset.mosaicProject === project.slug)
  card?.closest<HTMLElement>('[data-one-pager-project]')?.scrollIntoView({
    block: 'center',
    inline: 'nearest',
    behavior,
  })
}
