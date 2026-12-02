import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import {
  AnnotationRegions,
  containedPixels,
  openVideoAnnotation,
  regionOnVisibleSide,
} from '@/components/mosaic/ViewerAnnotations'
import { ProjectDetailsDock } from '@/components/one-pager/ProjectDetailsDock'
import { galleryProject } from '@/components/gallery/projects'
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
  const html = renderToStaticMarkup(
    <ProjectDetailsDock
      viewer={{
        project: { ...project, media: [media] },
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
      toggle={noop}
      expanded
      annotation={{
        mediaId: media.id,
        scope: 'after',
        id: 'area',
        fromRegion: true,
      }}
      selectAnnotation={noop}
      clearAnnotation={noop}
    />,
  )
  expect(html).toMatch(/<button[^>]+aria-expanded="true"[^>]*>After detail</)
  expect(html).toMatch(/<button[^>]+aria-expanded="false"[^>]*>Before detail</)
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
})
