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

it('restores a saved cover without moving media edits between slides, and clears a reverted order', () => {
  const saved = storage()
  const store = create()
  for (const invalid of [['pair'], ['movie', 'movie'], ['pair', 'missing']])
    store.changeSlideOrder('work', invalid)
  expect(saved.size).toBe(0)
  store.changeSlideOrder('work', ['pair', 'movie'])
  store.changeSegments('work', 'movie', [])
  const restored = create()
  const [cover, video] = restored.apply(projects, restored.getSnapshot())[0].media
  expect(cover).toBe(projects[0].media[1])
  expect(video).toMatchObject({ id: 'movie', segments: [], annotations: { slide: [item] } })
  expect(projects[0].media[0].id).toBe('movie')
  restored.changeSlideOrder('work', ['movie', 'pair'])
  expect(restored.changes(restored.getSnapshot()).projects?.work).not.toHaveProperty('slideOrder')
  expect(create().orderedMedia(projects[0])).toEqual(projects[0].media)
})

it('keeps new slides and drops retired and repeated IDs from old drafts and published orders', () => {
  const saved = storage()
  const slideOrder = ['retired', 'pair', 'pair']
  saved.set('portfolio.one-pager.slide-media.v1/work/slideOrder', JSON.stringify(slideOrder))
  const store = create()
  expect(store.changes(store.getSnapshot()).projects?.work.slideOrder).toEqual(['pair', 'movie'])
  const source = onePagerProjects(mosaicProjects, {}).find(project => project.id === 'freshbooks')!
  const first = 'freshbooks-new-client'
  const published = onePagerProjects(mosaicProjects, {
    projects: { freshbooks: { slideOrder: [first, 'retired', first] } },
  }).find(project => project.id === 'freshbooks')!
  expect(published.media.map(slide => slide.id)).toEqual([
    first, ...source.media.map(slide => slide.id).filter(id => id !== first),
  ])
})

it('persists project overlay colors independently, exports them with copy, and restores the authored color', () => {
  storage()
  const portfolio = onePagerProjects(mosaicProjects)
  const store = createMediaDraftStore(portfolio)
  expect(store.overlayIconTone('aarons-toolbox')).toBe('light')
  store.changeOverlayIconTone('aarons-toolbox', 'dark')
  const restored = createMediaDraftStore(portfolio)
  const changes = restored.changes(restored.getSnapshot())
  expect(mergeMediaChanges({ projects: { 'aarons-toolbox': { title: 'Toolbox' } } }, changes)).toEqual({
    projects: { 'aarons-toolbox': { title: 'Toolbox', overlayIconTone: 'dark' } },
  })
  const updated = restored.apply(portfolio, restored.getSnapshot())
  expect(updated.find(p => p.id === 'aarons-toolbox')?.overlayIconTone).toBe('dark')
  expect(updated.find(p => p.id === 'freshbooks')).toBe(portfolio.find(p => p.id === 'freshbooks'))
  restored.changeOverlayIconTone('aarons-toolbox', 'light')
  expect(restored.changes(restored.getSnapshot())).toEqual({})
})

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
  expect(fresh.changes(fresh.getSnapshot()).projects?.work.slides?.movie.segments).toEqual([])
})

it('merges media patches with existing text, titles, groups and other slides', () => {
  storage()
  const store = create()
  store.changeSlideOrder('work', ['pair', 'movie'])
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
        slideOrder: ['pair', 'movie'],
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

it('edits an annotation by ID while preserving its geometry, timing and siblings', () => {
  storage()
  const store = create()
  const timed = { ...item, time: { start: 2, end: 4 } }
  const other = { ...item, id: 'second' }
  store.changeAnnotations('work', 'movie', 'slide', [timed, other])
  store.changeAnnotationText('work', 'movie', 'slide', timed.id, 'markdown', 'New **body**')
  store.changeAnnotationText('work', 'movie', 'slide', timed.id, 'title', 'Updated title')
  const restored = create()
  expect(restored.apply(projects, restored.getSnapshot())[0].media[0].annotations?.slide).toEqual([
    { ...timed, markdown: 'New **body**', title: 'Updated title' }, other,
  ])
})
