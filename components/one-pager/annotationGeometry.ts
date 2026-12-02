import { normalizeAnnotationRect, type AnnotationRect } from '../mosaic/annotations'

type Point = { x: number; y: number }
export type Corner = 'nw' | 'ne' | 'sw' | 'se'
export type RegionGesture = 'draw' | 'move' | Corner

export const regionPrecision = 0.0001
function limit(value: number, min: number, max: number) {
  return Number(Math.min(max, Math.max(min, value)).toFixed(4))
}

/** Both pointer coordinates are fractions of the same rendered source. */
export function dragRegion(
  original: AnnotationRect,
  action: RegionGesture,
  start: Point,
  end: Point,
): AnnotationRect {
  const dx = end.x - start.x
  const dy = end.y - start.y
  if (action === 'move') {
    return {
      ...original,
      x: limit(original.x + dx, 0, 1 - original.width),
      y: limit(original.y + dy, 0, 1 - original.height),
    }
  }
  if (action === 'draw') {
    const box = normalizeAnnotationRect({ ...start, width: dx, height: dy })
    const x = limit(box.x, 0, 1 - regionPrecision)
    const y = limit(box.y, 0, 1 - regionPrecision)
    return {
      x,
      y,
      width: limit(box.width, regionPrecision, 1 - x),
      height: limit(box.height, regionPrecision, 1 - y),
    }
  }

  let left = original.x
  let top = original.y
  let right = left + original.width
  let bottom = top + original.height
  if (action.endsWith('w')) left = limit(left + dx, 0, right - regionPrecision)
  else right = limit(right + dx, left + regionPrecision, 1)
  if (action.startsWith('n')) top = limit(top + dy, 0, bottom - regionPrecision)
  else bottom = limit(bottom + dy, top + regionPrecision, 1)
  return {
    x: left,
    y: top,
    width: limit(right - left, regionPrecision, 1),
    height: limit(bottom - top, regionPrecision, 1),
  }
}
