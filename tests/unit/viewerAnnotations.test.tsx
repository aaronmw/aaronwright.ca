import { renderToStaticMarkup } from 'react-dom/server'
import { Children, isValidElement, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import {
  AnnotationRegions,
  containedPixels,
  openVideoAnnotation,
  prepareVideoAnnotation,
  regionOnVisibleSide,
} from '@/components/mosaic/ViewerAnnotations'
import { ProjectDetailsDock } from '@/components/one-pager/ProjectDetailsDock'
import { activeReadingIndex, projectReading } from '@/components/one-pager/detailReadingOrder'
import { galleryProject } from '@/components/gallery/projects'
import { ProjectAnnotationList } from '@/components/one-pager/ProjectAnnotationList'
import { annotationTuningTargets, portfolioTuningOptions } from '@/components/one-pager/elementTuning'
import { annotationTarget } from '@/components/one-pager/tuningTargets'
import { slideTitleKey } from '@/components/one-pager/noteDrafts'
import { mosaicProjects } from '@/lib/mosaic'
import type { SlideAnnotation } from '@/components/mosaic/annotations'

const before: SlideAnnotation = {
  id: 'area',
  title: 'Before detail',
  markdown: 'Before **note**.',
  rect: { x: 0.25, y: 0.3, width: 0.1, height: 0.15 },
}
const after = { ...before, title: 'After detail', markdown: 'After note.' }
const project = galleryProject(
  mosaicProjects.find(item => item.id === 'loopio')!,
)
const media = {
  ...project.media[0],
  annotations: { before: [before], after: [after] },
}
const noop = () => {}

it('links each saved annotation to its own slide, side and contextual editor', () => {
  const movie = { ...project.media[1], video: true, title: 'Recording', annotations: {
    slide: [{ ...before, time: { start: 5, end: 9 } }],
  } }
  const annotated = { ...project, media: [media, movie] }
  const open = vi.fn()
  const list = ProjectAnnotationList({ project: annotated, open })
  const markup = renderToStaticMarkup(list)
  expect(markup).toContain('Before detail · Before/After · Before')
  expect(markup).toContain('After detail · Before/After · After')
  expect(markup).toContain('Before detail · Recording · 5–9s')
  expect(markup).not.toMatch(/Add annotation|<select/)
  for (const row of Children.toArray(list.props.children)) {
    if (!isValidElement<{ children: ReactNode }>(row) ||
        !isValidElement<{ onClick: () => void }>(row.props.children)) throw new Error('Expected an annotation link')
    row.props.children.props.onClick()
  }
  const mount = vi.fn()
  const { targets } = portfolioTuningOptions([annotated], annotationTuningTargets([annotated]), undefined, undefined, mount)
  const locations = [
    { mediaId: media.id, scope: 'before', noteId: before.id },
    { mediaId: media.id, scope: 'after', noteId: after.id },
    { mediaId: movie.id, scope: 'slide', noteId: before.id },
  ] as const
  expect(open.mock.calls).toEqual(locations.map(location => [annotated, location]))
  const node = {} as HTMLElement
  const { signal } = new AbortController()
  const context = { surface: 'tune' as const, focusFilter: vi.fn(), createPreviewSlot: vi.fn() }
  for (const location of locations) {
    const fieldFor = (id: string) => {
      const target = targets.find(target => target.id === id)
      const group = target && 'popupFields' in target && target.popupFields?.[0]
      const field = group && group.kind === 'group' && group.fields[0]
      if (!field || field.kind !== 'custom') throw new Error(`Missing annotation panel for ${id}`)
      return field
    }
    fieldFor(annotationTarget(project.id, location.mediaId, location.scope, location.noteId) + '/title').mount(node, signal, context)
    expect(mount).toHaveBeenLastCalledWith(project.id, 'annotation', node, signal, context, location)
    fieldFor(slideTitleKey(project.id, location.mediaId, location.scope === 'slide' ? undefined : location.scope)).mount(node, signal, context)
    expect(mount).toHaveBeenLastCalledWith(project.id, 'annotation', node, signal, context, { mediaId: location.mediaId, scope: location.scope })
  }
  expect(renderToStaticMarkup(<ProjectAnnotationList project={project} open={open} />)).toContain('No annotations yet.')
})

it('clips hit targets and removes fully covered regions from the tab order', () => {
  // The divider slopes right. This region is split at its upper edge.
  const boundary = { top: 0.05, bottom: 0.85 }
  expect(regionOnVisibleSide(before.rect, 'before', boundary)).toBe(true)
  expect(regionOnVisibleSide(before.rect, 'after', boundary)).toBe(true)
  const html = (scope: 'before' | 'after', x: number) =>
    renderToStaticMarkup(
      <AnnotationRegions
        media={media}
        scope={scope}
        boundary={{ top: x, bottom: x }}
        selected={null}
        select={noop}
      />,
    )
  expect(html('before', 0)).not.toContain('<button')
  expect(html('after', 0)).toContain('aria-label="After detail"')
  expect(html('before', 1)).toContain('aria-label="Before detail"')
  expect(html('after', 1)).not.toContain('<button')
})

it('keeps the selected note under its own side, even with the same annotation ID', () => {
  const slides = [{ ...media, annotations: {
    ...media.annotations, slide: [{ ...before, title: 'Whole comparison' }],
  } }]
  const order = projectReading(slides)
  const annotation = { mediaId: media.id, scope: 'after' as const, id: 'area', fromRegion: true }
  const html = renderToStaticMarkup(
    <ProjectDetailsDock
      reading={{ ...order, position: activeReadingIndex(order.stops, 0, media, 'after', annotation), navigate: noop, arrival: null }}
      viewer={{
        project: { ...project, media: slides },
        index: 0,
        open: true,
        origin: null,
        onRequestClose: noop,
        onExited: noop,
        onIndexChange: noop,
      }}
      phase="after"
      selectSlide={noop}
      selectPhase={noop}
      disabled={false}
      expanded
      annotation={annotation}
      selectAnnotation={noop}
      clearAnnotation={noop}
    />,
  )
  const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? []
  const afterButton = buttons.find(button => button.includes('>After detail</span>'))
  const beforeButton = buttons.find(button => button.includes('>Before detail</span>'))
  expect(afterButton).toContain('aria-expanded="true"')
  expect(afterButton).toContain('fa-square-minus')
  expect(beforeButton).toContain('aria-expanded="false"')
  expect(beforeButton).toContain('fa-square-plus')
  expect(buttons.find(button => button.includes('>Whole comparison</span>'))).toContain('aria-expanded="false"')
  expect(html).toContain('Before <strong>note</strong>')
  expect(html).toContain('After note.')
})

it('pauses where clicked, and seeks from the dock only when outside the note’s range', () => {
  const video = { currentTime: 12, pause: vi.fn() }
  const timed = { ...before, time: { start: 8, end: 12 } }
  const open = (fromRegion: boolean) =>
    openVideoAnnotation(video as unknown as HTMLVideoElement, timed, fromRegion)
  open(true)
  expect(video.currentTime).toBe(12)
  open(false)
  expect(video.currentTime).toBe(8)
  video.currentTime = 10
  open(false)
  expect(video.currentTime).toBe(10)
  expect(video.pause).toHaveBeenCalledTimes(3)
})

it('anchors boxes to source pixels inside portrait and landscape letterboxing', () => {
  const box = { width: 240, height: 240 }
  expect(containedPixels(box, 400, 200)).toEqual({
    x: 0,
    y: 60,
    width: 240,
    height: 120,
  })
  expect(containedPixels(box, 200, 400)).toEqual({
    x: 60,
    y: 0,
    width: 120,
    height: 240,
  })
  expect(containedPixels({ width: 2400, height: 1272 }, 1280, 848)).toEqual({
    x: 240,
    y: 0,
    width: 1920,
    height: 1272,
  })
})

it('waits for video metadata and the requested seek, and cancels a superseded link', () => {
  const ready = vi.fn()
  const stale = vi.fn()
  const video = Object.assign(new EventTarget(), {
    readyState: 0, preload: 'none', networkState: 1, NETWORK_LOADING: 2, load: vi.fn(),
    currentTime: 1, seeking: true, pause: vi.fn(),
  })
  const note = { ...before, time: { start: 8, end: 12 } }
  const prepare = (open: () => void) => prepareVideoAnnotation(video as unknown as HTMLVideoElement, note, open)
  prepare(stale)()
  prepare(ready)
  expect(video.preload).toBe('metadata')
  expect(video.load).toHaveBeenCalledOnce()
  expect(video.currentTime).toBe(1)
  video.readyState = 1
  video.dispatchEvent(new Event('loadedmetadata'))
  expect(video.currentTime).toBe(8)
  expect(video.pause).toHaveBeenCalledOnce()
  expect(ready).not.toHaveBeenCalled()
  video.seeking = false
  video.dispatchEvent(new Event('seeked'))
  video.dispatchEvent(new Event('seeked'))
  expect(ready).toHaveBeenCalledOnce()
  expect(stale).not.toHaveBeenCalled()
})
