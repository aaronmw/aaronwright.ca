import { comparisonSides } from '../mosaic/comparison'
import type { AnnotationScope, SlideAnnotation } from '../mosaic/annotations'
import type { MosaicMedia } from '../mosaic/types'

export type ReadingStop = {
  slideIndex: number
  scope: AnnotationScope
  note?: SlideAnnotation
}

export function nextReadingStop(stops: ReadingStop[], current: number) {
  const restart = current === stops.length - 1
  // The opening state is the first slide body (Before for a comparison),
  // even when that comparison has slide-wide annotations above its phases.
  const position = restart ? stops.findIndex(stop => !stop.note) : current + 1
  return { stop: stops[position], position, restart }
}

export function detailReadingOrder(slides: MosaicMedia[]): ReadingStop[] {
  const stops: ReadingStop[] = []
  slides.forEach((media, slideIndex) => {
    function append(scope: AnnotationScope, hasBody: boolean) {
      if (hasBody) stops.push({ slideIndex, scope })
      for (const note of media.annotations?.[scope] ?? []) stops.push({ slideIndex, scope, note })
    }
    append('slide', !media.comparison)
    if (media.comparison) {
      for (const side of comparisonSides) append(side, true)
    }
  })
  return stops
}
