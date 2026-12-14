import type { SlideAnnotations } from '../mosaic/annotations'
import type { CursorDemo } from '../comparison/types'
import type { MosaicProject, MosaicSegment, OverlayIconTone } from '../mosaic/types'

export type SlideMediaPatch = { segments?: MosaicSegment[]; annotations?: SlideAnnotations; cursorDemo?: CursorDemo }
type ProjectMediaPatch = {
  overlayIconTone?: OverlayIconTone
  slideOrder?: string[]
  slides?: Record<string, SlideMediaPatch>
}
export type MediaChanges = {
  projects?: Record<string, ProjectMediaPatch>
}

/** Published media uses the same project and slide IDs as the panel export. */
export const publishedMedia: MediaChanges = {
  projects: { 'aarons-toolbox': { overlayIconTone: 'light' } },
}

/** Keep surviving IDs once and append slides added since the order was saved. */
export function resolveSlideOrder(ids: string[], order: readonly string[]) {
  const remaining = new Set(ids)
  return order.filter(id => remaining.delete(id)).concat(Array.from(remaining))
}

export function orderedMedia(project: MosaicProject, order?: string[]) {
  if (!order) return project.media
  const byId = new Map(project.media.map(slide => [slide.id, slide]))
  return resolveSlideOrder(Array.from(byId.keys()), order).map(id => byId.get(id)!)
}

export function applyMediaChanges<T extends MosaicProject>(
  projects: T[],
  changes: MediaChanges,
): T[] {
  if (!changes.projects) return projects
  return projects.map(project => {
    const patch = changes.projects?.[project.id]
    if (!patch) return project
    const slides = patch.slides
    const ordered = orderedMedia(project, patch.slideOrder)
    return {
      ...project,
      ...(patch.overlayIconTone && { overlayIconTone: patch.overlayIconTone }),
      media: !slides ? ordered : ordered.map(media => {
        const patch = slides[media.id]
        if (!patch) return media
        const pair = media.comparison
        const hover = pair?.after.hover
        return {
          ...media,
          ...(patch.cursorDemo && pair && hover && {
            comparison: {
              ...pair,
              after: { ...pair.after, hover: { ...hover, cursor: patch.cursorDemo } },
            },
          }),
          ...(patch.segments && { segments: patch.segments }),
          ...(patch.annotations && { annotations: { ...media.annotations, ...patch.annotations } }),
        }
      }),
    }
  })
}
