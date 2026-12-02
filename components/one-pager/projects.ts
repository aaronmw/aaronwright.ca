import type { MosaicProject } from '../mosaic/types'
import { galleryProject } from '../gallery/projects'
import { applyMediaChanges, publishedMedia } from './publishedMedia'
import { onePagerThemes, surfaceColors } from './themes'

export const onePagerGroups = [
  {
    id: 'product-redesigns',
    title: 'Product redesigns',
    projects: ['loopio', 'freshbooks'],
  },
  {
    id: 'websites',
    title: 'Websites',
    projects: ['cycles-dot-money', 'informal-systems', 'age-dot-fund'],
  },
  {
    id: 'apps-tools',
    title: 'Apps & tools',
    projects: [
      'aarons-toolbox',
      'nextphrase-dot-app',
      'radio-app',
      'gift-exchanges',
    ],
  },
] as const

/** Authored order is independent of the Gallery shelf; media stays shared. */
export function onePagerProjects(projects: MosaicProject[], media = publishedMedia) {
  const ordered = onePagerGroups.flatMap(group =>
    group.projects.map(id => {
      const project = projects.find(project => project.id === id)
      if (!project) throw new Error(`Missing one-pager project: ${id}`)
      const theme = onePagerThemes[id]
      return {
        ...galleryProject(project),
        accentStyle: theme.accentStyle,
        viewerAccentStyle: {
          ...('viewerAccentStyle' in theme ? theme.viewerAccentStyle : theme.accentStyle),
          ...surfaceColors(theme),
        },
      }
    }),
  )
  return applyMediaChanges(ordered, media)
}

export function positionOnePagerProject(
  project: MosaicProject,
  root: HTMLElement,
) {
  const card = Array.from(
    root.querySelectorAll<HTMLElement>('[data-mosaic-project]'),
  ).find(card => card.dataset.mosaicProject === project.slug)
  // Scroll the media, not the taller text wrapper: the return target must fit in view.
  card?.closest<HTMLElement>('[data-gallery-slot]')?.scrollIntoView({
    block: 'center',
    inline: 'nearest',
    behavior: 'instant',
  })
}
