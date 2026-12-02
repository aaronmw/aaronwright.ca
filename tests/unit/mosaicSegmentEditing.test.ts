import { expect, it } from 'vitest'
import {
  addSegment,
  segmentMoveBounds,
  translateSegment,
} from '@/components/mosaic/segmentEditing'

const segment = (start: number, end: number) => ({
  start,
  end,
  fadeIn: false,
  fadeOut: false,
})

it('clamps translation to temporal neighbors regardless of playback order and preserves length', () => {
  const segments = [segment(8, 10), segment(3, 5), segment(0, 2)]
  expect(segmentMoveBounds(segments, 1, 12)).toEqual({ min: 2, max: 6 })
  expect(translateSegment(segments, 1, 12, -100)).toMatchObject({
    start: 2,
    end: 4,
  })
  expect(translateSegment(segments, 1, 12, 100)).toMatchObject({
    start: 6,
    end: 8,
  })
  expect(translateSegment(segments, 1, 12, 0.43)).toMatchObject({
    start: 3.43,
    end: 5.43,
  })
  expect(segments[1]).toMatchObject({ start: 3, end: 5 })
})
it('stops at touching neighbors and does not drag through an existing overlap', () => {
  const segments = [segment(0, 2), segment(2, 4), segment(4, 6)]
  expect(segmentMoveBounds(segments, 1, 6)).toEqual({ min: 2, max: 2 })
  expect(
    translateSegment([segment(0, 3), segment(2, 4)], 1, 10, 5),
  ).toMatchObject({ start: 2, end: 4 })
})
it('adds in a free gap, or splits the selected segment when there is no gap', () => {
  expect(
    addSegment([segment(2, 4), segment(8, 10)], 0, 12, 'new')[1],
  ).toMatchObject({ id: 'new', start: 4, end: 8 })
  const split = addSegment([segment(0, 10)], 0, 10, 'new')
  expect(split.map(({ start, end }) => [start, end])).toEqual([
    [0, 5],
    [5, 10],
  ])
})

it('preserves the selected clip’s framing and speed when splitting and moving', () => {
  const composition = {
    focal: { x: 0.4, y: 0.6 },
    target: { x: 0.5, y: 0.5 },
    zoom: 2,
  }
  const source = {
    ...segment(0, 4),
    speed: 0.3,
    composition,
    fadeIn: true,
    fadeInColor: 'white' as const,
  }
  const clips = addSegment([source], 0, 4, 'added')
  expect(clips[0]).toEqual({ ...source, end: 2 })
  expect(clips[1]).toEqual({
    ...segment(2, 4),
    id: 'added',
    speed: 0.3,
    composition,
  })
  expect(clips[1].composition).not.toBe(composition)
  expect(translateSegment([source], 0, 8, 1)).toEqual({
    ...source,
    start: 1,
    end: 5,
  })
})
