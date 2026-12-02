import { afterEach, expect, it, vi } from 'vitest'
import {
  isAnnotationVisibleAt,
  normalizeAnnotationRect,
  type SlideAnnotation,
} from '@/components/mosaic/annotations'
import type { MosaicProject, MosaicSegment } from '@/components/mosaic/types'
import { createMediaDraftStore, mergeMediaChanges } from '@/components/one-pager/mediaDrafts'
import { onePagerProjects } from '@/components/one-pager/projects'
import { mosaicProjects } from '@/lib/mosaic'

const item: SlideAnnotation = {
  id: 'detail',
  title: 'Detail',
  markdown: 'A **detail**.',
  rect: { x: 0.2, y: 0.4, width: 0.3, height: 0.1 },
}
const segment: MosaicSegment = {
  start: 1.5,
  end: 12,
  fadeIn: true,
  fadeOut: false,
  fadeInColor: 'white',
  composition: { focal: { x: 0.7, y: 0.2 }, target: { x: 0.5, y: 0.5 }, zoom: 2 },
}
const projects: MosaicProject[] = [
  {
    id: 'work',
    slug: 'work',
    title: 'Work',
    summary: '',
    composition: segment.composition!,
    media: [
      {
        id: 'movie',
        slug: 'movie',
        src: '/movie.mp4',
        alt: 'Video',
        width: 16,
        height: 9,
        video: true,
        segments: [segment],
        annotations: { slide: [item] },
      },
      {
        id: 'pair',
        slug: 'pair',
        src: '/after.png',
        alt: 'Comparison',
        width: 4,
        height: 3,
        video: false,
        comparison: {
          before: { src: '/before.png', alt: 'Before', width: 4, height: 3 },
          after: { src: '/after.png', alt: 'After', width: 4, height: 3 },
        },
        annotations: { before: [item], after: [item] },
      },
    ],
  },
]

function storage() {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  })
  vi.stubGlobal('window', new EventTarget())
  return saved
}
const create = () => createMediaDraftStore(projects)
afterEach(() => vi.unstubAllGlobals())

it('clips source rectangles and filters timed annotations at exact media boundaries', () => {
  expect(normalizeAnnotationRect(item.rect)).toEqual(item.rect)
  expect(normalizeAnnotationRect({ x: -0.25, y: 0.75, width: 0.75, height: 0.5 })).toEqual({
    x: 0,
    y: 0.75,
    width: 0.5,
    height: 0.25,
  })
  expect(normalizeAnnotationRect({ x: 0.5, y: 0.75, width: -0.75, height: -0.25 })).toEqual({
    x: 0,
    y: 0.5,
    width: 0.5,
    height: 0.25,
  })
  const timed = { ...item, time: { start: 2, end: 4 } }
  expect([1.5, 2, 3, 4].map(t => isAnnotationVisibleAt(timed, t))).toEqual([
    false,
    true,
    true,
    false,
  ])
  expect(isAnnotationVisibleAt(item, NaN)).toBe(true)
})

it('persists independently by media and scope, including explicit clears and old segment IDs', () => {
  const saved = storage()
  const store = create()
  const timed = { ...item, time: { start: 2, end: 4 } }
  const before = { ...item, markdown: 'Only the original.' }
  const sequence = [segment, { ...segment, id: 'later', start: 20, end: 25, speed: 2 }]
  store.changeSegments('work', 'movie', sequence)
  store.changeAnnotations('work', 'movie', 'slide', [timed])
  store.changeAnnotations('work', 'pair', 'before', [before])
  store.changeAnnotations('work', 'pair', 'after', [])
  const restored = create()
  expect(restored.getSnapshot()).toBe(restored.getSnapshot())
  expect(restored.getServerSnapshot()).toEqual({})
  const result = restored.apply(projects, restored.getSnapshot())[0].media
  expect(result[0].segments).toEqual(sequence)
  expect(result[0].annotations?.slide).toEqual([timed])
  expect(result[1].annotations).toEqual({ before: [before], after: [] })
  restored.changeSegments('work', 'movie', undefined)
  restored.changeAnnotations('work', 'pair', 'before', [item])
  const again = create()
  expect(again.changes(again.getSnapshot())).toEqual({
    projects: {
      work: {
        slides: {
          movie: { segments: [], annotations: { slide: [timed] } },
          pair: { annotations: { after: [] } },
        },
      },
    },
  })
  const media = again.apply(projects, again.getSnapshot())[0].media
  expect(media[0].segments).toEqual([])
  expect(media[1].annotations?.before).toBe(projects[0].media[1].annotations?.before)
  again.changeAnnotations('work', 'movie', 'slide', [item])
  again.changeAnnotations('work', 'pair', 'after', [item])
  again.changeSegments('work', 'movie', [segment])
  expect(saved.size).toBe(0)
  expect(create().apply(projects, create().getSnapshot())).toBe(projects)
})

it('keeps unaffected drafts when another tab edits a different list on the same slide', () => {
  storage()
  const first = create(),
    second = create()
  first.getSnapshot()
  second.getSnapshot()
  const notify = vi.fn()
  const stop = first.subscribe(notify)
  first.changeAnnotations('work', 'pair', 'before', [])
  second.changeAnnotations('work', 'pair', 'after', [])
  const resync = Object.assign(new Event('storage'), { key: null })
  window.dispatchEvent(resync)
  expect(first.apply(projects, first.getSnapshot())[0].media[1].annotations).toEqual({
    before: [],
    after: [],
  })
  const snap = first.getSnapshot()
  window.dispatchEvent(resync)
  expect(first.getSnapshot()).toBe(snap)
  expect(notify).toHaveBeenCalledTimes(2)
  stop()
})

it('ignores malformed lists without losing valid siblings and keeps blocked writes exportable', () => {
  const saved = storage()
  const store = create()
  store.changeSegments('work', 'movie', [])
  const [segmentKey] = Array.from(saved.keys())
  saved.set(segmentKey, '{broken')
  store.changeAnnotations('work', 'movie', 'slide', [])
  const [_, annotationKey] = Array.from(saved.keys())
  const fresh = create()
  expect(fresh.apply(projects, fresh.getSnapshot())[0].media[0].annotations?.slide).toEqual([])
  for (const invalid of [
    [{ ...item, rect: { ...item.rect, width: 1 } }],
    [{ ...item, time: { start: 7, end: 7 } }],
    [item, item],
  ]) {
    saved.set(annotationKey, JSON.stringify(invalid))
    expect(create().getSnapshot()).toEqual({})
  }
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw Error('Storage unavailable')
  })
  fresh.changeSegments('work', 'movie', [])
  expect(fresh.changes(fresh.getSnapshot()).projects?.work.slides.movie.segments).toEqual([])
})

it('merges media patches with existing text, titles, groups and other slides', () => {
  storage()
  const store = create()
  store.changeSegments('work', 'movie', [])
  store.changeAnnotations('work', 'pair', 'after', [])
  const text = {
    intro: { headline: 'A headline' },
    groups: { design: { title: 'Design' } },
    projects: {
      work: {
        summary: 'Summary',
        slides: {
          movie: { title: 'Video', markdown: 'Notes' },
          pair: { before: 'Notes', phaseTitles: { after: 'Result' } },
          still: { title: 'Image' },
        },
      },
      another: { title: 'Another project' },
    },
  }
  expect(mergeMediaChanges(text, store.changes(store.getSnapshot()))).toEqual({
    ...text,
    projects: {
      ...text.projects,
      work: {
        summary: 'Summary',
        slides: {
          ...text.projects.work.slides,
          movie: { ...text.projects.work.slides.movie, segments: [] },
          pair: { ...text.projects.work.slides.pair, annotations: { after: [] } },
        },
      },
    },
  })
  expect(text.projects.work.slides.movie).not.toHaveProperty('segments')
})

it('applies published annotations to generated comparison and ordinary slides by stable ID', () => {
  const result = onePagerProjects(mosaicProjects, {
    projects: {
      freshbooks: {
        slides: {
          'freshbooks-comparison': { annotations: { before: [item], after: [] } },
          'freshbooks-shared-patterns': { annotations: { slide: [item] } },
        },
      },
    },
  })
  const media = result.find(project => project.id === 'freshbooks')!.media
  expect(media.find(slide => slide.comparison)?.annotations).toEqual({ before: [item], after: [] })
  expect(media.find(slide => slide.id === 'freshbooks-shared-patterns')?.annotations).toEqual({
    slide: [item],
  })
})
