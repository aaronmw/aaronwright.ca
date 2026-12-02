import { describe, expect, it } from 'vitest'
import { dragRegion, regionPrecision } from '@/components/one-pager/annotationGeometry'

const rect = { x: 0.2, y: 0.3, width: 0.4, height: 0.5 }
const start = { x: 0.3, y: 0.4 }

describe('annotation editor geometry', () => {
  it('draws backward from the pointer origin and clips to the source', () => {
    expect(dragRegion(rect, 'draw', start, { x: -0.6, y: 0.1 })).toEqual({
      x: 0,
      y: 0.1,
      width: 0.3,
      height: 0.3,
    })
    expect(dragRegion(rect, 'draw', start, { x: 2, y: 2 })).toEqual({
      x: 0.3,
      y: 0.4,
      width: 0.7,
      height: 0.6,
    })
  })
  it('moves without shrinking at the media edges', () => {
    expect(dragRegion(rect, 'move', start, { x: -0.2, y: 1.8 })).toEqual({
      ...rect,
      x: 0,
      y: 0.5,
    })
  })
  it.each([
    ['nw', { x: 0.3, y: 0.4, width: 0.3, height: 0.4 }],
    ['ne', { x: 0.2, y: 0.4, width: 0.5, height: 0.4 }],
    ['sw', { x: 0.3, y: 0.3, width: 0.3, height: 0.6 }],
    ['se', { x: 0.2, y: 0.3, width: 0.5, height: 0.6 }],
  ] as const)('keeps the opposite corner fixed when resizing from %s', (corner, result) => {
    expect(dragRegion(rect, corner, start, { x: 0.4, y: 0.5 })).toEqual(result)
  })
  it('keeps a region selectable when a handle crosses its opposite corner', () => {
    expect(dragRegion(rect, 'se', start, { x: -2, y: -1 })).toEqual({
      ...rect,
      width: regionPrecision,
      height: regionPrecision,
    })
  })
})
