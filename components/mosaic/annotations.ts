import type { MosaicProject } from './types'

export const annotationScopes = ['slide', 'before', 'after'] as const
export type AnnotationScope = (typeof annotationScopes)[number]

/** Fractions of the source image or video, independent of its displayed size. */
export type AnnotationRect = { x: number; y: number; width: number; height: number }

export type SlideAnnotation = {
  id: string
  title: string
  markdown: string
  rect: AnnotationRect
  /** Source-video seconds, including start and excluding end. */
  time?: { start: number; end: number }
}

export type SlideAnnotations = Partial<Record<AnnotationScope, SlideAnnotation[]>>

export type AnnotationLocation = { mediaId: string; scope: AnnotationScope; noteId: string }
export type AnnotationEditorLocation = Omit<AnnotationLocation, 'noteId'> & { noteId?: string }

export function projectAnnotations(project: MosaicProject) {
  return project.media.flatMap(media => annotationScopes.flatMap(scope =>
    (media.annotations?.[scope] ?? []).map((note, index) => ({
      media, note, index, location: { mediaId: media.id, scope, noteId: note.id },
    })),
  ))
}

/** Clip either drag direction to the source bounds. A missed drag has zero area. */
export function normalizeAnnotationRect(rect: AnnotationRect): AnnotationRect {
  function axis(origin: number, length: number) {
    if (!Number.isFinite(origin) || !Number.isFinite(length)) return [0, 0]
    const low = Math.min(origin, origin + length)
    const start = Math.max(0, Math.min(1, low))
    const size = Math.max(0, Math.min(1 - start, Math.abs(length) + Math.min(0, low)))
    return [start, size]
  }
  const [x, width] = axis(rect.x, rect.width)
  const [y, height] = axis(rect.y, rect.height)
  return { x, y, width, height }
}

export function isAnnotationVisibleAt(annotation: SlideAnnotation, seconds: number) {
  return !annotation.time || (seconds >= annotation.time.start && seconds < annotation.time.end)
}
