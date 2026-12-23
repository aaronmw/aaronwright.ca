import { comparisonSides } from '../mosaic/comparison'
import type { AnnotationScope, SlideAnnotation } from '../mosaic/annotations'
import type { ComparisonState, MosaicMedia } from '../mosaic/types'
import type { SelectedAnnotation } from '../mosaic/ViewerAnnotations'

export type ReadingStop = {
  slideIndex: number
  scope: AnnotationScope
  note?: SlideAnnotation
}

export function readingActionInstance(media: MosaicMedia[], stop: ReadingStop) {
  const id = media[stop.slideIndex].id
  return stop.note ? `${id}/${stop.scope}/${encodeURIComponent(stop.note.id)}` : `${id}/${stop.scope}`
}

export function activeReadingIndex(
  stops: ReadingStop[],
  slideIndex: number,
  media: MosaicMedia,
  phase: ComparisonState,
  annotation?: SelectedAnnotation | null,
) {
  if (annotation?.mediaId === media.id) {
    const selected = stops.findIndex(
      (stop) =>
        stop.slideIndex === slideIndex &&
        stop.scope === annotation.scope &&
        stop.note?.id === annotation.id,
    )
    if (selected >= 0) return selected
  }
  const scope = media.comparison
    ? phase === 'after'
      ? 'after'
      : 'before'
    : 'slide'
  return stops.findIndex(
    (stop) =>
      stop.slideIndex === slideIndex && stop.scope === scope && !stop.note,
  )
}

export function readingDestination(stops: ReadingStop[], position: number) {
  return { stop: stops[position], position }
}

export function adjacentReadingStop(
  stops: ReadingStop[],
  current: number,
  delta: -1 | 1,
) {
  const position = current + delta
  return stops[position] ? readingDestination(stops, position) : null
}

/** Start on the slide body (Before for a comparison), even when slide-wide
 * annotations appear above its phases in the tree. */
export function slideOpeningIndex(stops: ReadingStop[], slideIndex: number) {
  return stops.findIndex((stop) => stop.slideIndex === slideIndex && !stop.note)
}

export type ReadingNode = ReadingStop & {
  id: string
  position?: number
  children: ReadingNode[]
}

/** Build the hierarchy and its linear navigation order together. A comparison
 * has no separate body, so its first stop can be a slide-wide annotation. */
export function projectReading(slides: MosaicMedia[]) {
  const stops: ReadingStop[] = []
  const nodes = slides.map((media, slideIndex) => {
    function node(scope: AnnotationScope): ReadingNode {
      const id = scope === 'slide' ? media.id : scope
      const comparison = scope === 'slide' && media.comparison
      const position = comparison
        ? undefined
        : stops.push({ slideIndex, scope }) - 1
      const children: ReadingNode[] = (media.annotations?.[scope] ?? []).map(
        (note) => ({
          id: `annotation-${note.id}`,
          slideIndex,
          scope,
          note,
          children: [],
          position: stops.push({ slideIndex, scope, note }) - 1,
        }),
      )
      if (comparison) children.push(...comparisonSides.map(node))
      return { id, slideIndex, scope, position, children }
    }
    return node('slide')
  })
  return { stops, nodes }
}

export function detailReadingOrder(slides: MosaicMedia[]) {
  return projectReading(slides).stops
}
