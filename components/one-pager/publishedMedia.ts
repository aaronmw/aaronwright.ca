import type { SlideAnnotations } from '../mosaic/annotations'
import type { MosaicProject, MosaicSegment } from '../mosaic/types'

export type SlideMediaPatch = { segments?: MosaicSegment[]; annotations?: SlideAnnotations }
export type MediaChanges = {
  projects?: Record<string, { slides: Record<string, SlideMediaPatch> }>
}

/** Published per-slide media uses the project and slide IDs from the panel export. */
export const publishedMedia: MediaChanges = {}

export function applyMediaChanges<T extends MosaicProject>(
  projects: T[],
  changes: MediaChanges,
): T[] {
  if (!changes.projects) return projects
  return projects.map(project => {
    const slides = changes.projects?.[project.id]?.slides
    if (!slides) return project
    return {
      ...project,
      media: project.media.map(media => {
        const patch = slides[media.id]
        if (!patch) return media
        return {
          ...media,
          ...(patch.segments && { segments: patch.segments }),
          ...(patch.annotations && { annotations: { ...media.annotations, ...patch.annotations } }),
        }
      }),
    }
  })
}
