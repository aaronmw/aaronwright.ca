import type { MosaicSegment } from './types'

export function segmentMoveBounds(
  segments: readonly MosaicSegment[],
  index: number,
  duration: number,
) {
  const current = segments[index]
  let left = 0,
    right = duration
  for (let i = 0; i < segments.length; i++) {
    if (i === index) continue
    const other = segments[i]
    if (other.end <= current.start) left = Math.max(left, other.end)
    else if (other.start >= current.end) right = Math.min(right, other.start)
    else return { min: current.start, max: current.start }
  }
  return { min: left, max: right - (current.end - current.start) }
}

export function translateSegment(
  segments: readonly MosaicSegment[],
  index: number,
  duration: number,
  delta: number,
): MosaicSegment {
  const segment = segments[index]
  const bounds = segmentMoveBounds(segments, index, duration)
  const start = Math.max(
    bounds.min,
    Math.min(bounds.max, Math.round((segment.start + delta) * 100) / 100),
  )
  return { ...segment, start, end: segment.end + (start - segment.start) }
}

export function addSegment(
  segments: readonly MosaicSegment[],
  index: number,
  duration: number,
  id: string,
) {
  const sorted = [...segments].sort((a, b) => a.start - b.start)
  const gaps: { start: number; end: number }[] = []
  let end = 0
  for (const segment of sorted) {
    if (segment.start - end >= 0.01)
      gaps.push({ start: end, end: segment.start })
    end = Math.max(end, segment.end)
  }
  if (duration - end >= 0.01) gaps.push({ start: end, end: duration })
  const selected = segments[index]
  const gap = gaps.find(gap => gap.start >= selected.end) ?? gaps[0]
  const next = [...segments]
  let start: number, finish: number
  if (gap) {
    start = gap.start
    finish = Math.min(gap.end, start + 5)
  } else {
    start = (selected.start + selected.end) / 2
    finish = selected.end
    next[index] = { ...selected, end: start }
  }
  next.splice(index + 1, 0, {
    id,
    start,
    end: finish,
    fadeIn: false,
    fadeOut: false,
    ...(selected.speed !== undefined ? { speed: selected.speed } : {}),
    ...(selected.composition
      ? { composition: structuredClone(selected.composition) }
      : {}),
  })
  return next
}
