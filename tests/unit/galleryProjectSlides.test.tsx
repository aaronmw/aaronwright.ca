import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
import { MosaicSlideNavigation } from '@/components/mosaic/MosaicSlideNavigation'
import {
  createSlideClickGuard,
  projectSlideNotes,
  projectViewerSlides,
} from '@/components/mosaic/projectSlides'
import { viewerReturnGeometry } from '@/components/mosaic/viewerReturn'
import { readMosaicLocation, mosaicUrl } from '@/components/mosaic/routing'
import {
  bindComparisonRange,
  comparisonInputBounds,
} from '@/components/comparison/comparisonInput'
import { ImageComparison } from '@/components/comparison/ImageComparison'

const projects = mosaicProjects.map(galleryProject)
const toolbox = projects.find(project => project.id === 'aarons-toolbox')!
const loopio = projects.find(project => project.id === 'loopio')!

afterEach(() => vi.unstubAllGlobals())

describe('Gallery project slides', () => {
  it('appends only the distinct authored extras without mutating the Work collection', () => {
    expect(loopio.media.map(media => media.id)).toEqual([
      'loopio-comparison',
      'loopio-shared-system',
    ])
    expect(
      projects
        .find(project => project.id === 'freshbooks')!
        .media.map(media => media.id),
    ).toEqual(['freshbooks-comparison', 'freshbooks-shared-patterns'])
    expect(toolbox.media.map(media => media.id)).toEqual([
      'aarons-toolbox-overview',
      'normalizer',
      'randomizer',
      'componentizer',
      'distributor',
      'selection-saver',
    ])
    expect(mosaicProjects.every(project => project.media.length === 1)).toBe(
      true,
    )
    for (const project of projects)
      expect(
        project.media.slice(1).every(media => media.description?.trim()),
      ).toBe(true)
  })
  it('uses per-slide Markdown and comparison states, with project-copy fallback', () => {
    expect(projectSlideNotes(toolbox, toolbox.media[1], 'midpoint')).toBe(
      toolbox.media[1].description?.trim(),
    )
    expect(
      projectSlideNotes(
        toolbox,
        { ...toolbox.media[1], description: '  ' },
        'midpoint',
      ),
    ).toBe(toolbox.longSummary)
    expect(projectSlideNotes(loopio, loopio.media[0], 'before')).toBe(
      loopio.comparisonBlurbs?.before,
    )
    expect(projectSlideNotes(loopio, loopio.media[1], 'before')).toBe(
      loopio.media[1].description?.trim(),
    )
  })
  it('attaches video sources to the active slide only and never autoplays inactive or reduced-motion media', () => {
    const first = projectViewerSlides(toolbox, 0, true)[0]
    expect(first.type === 'video' && first.sources).toHaveLength(1)
    expect(first.type === 'video' && first.autoPlay).toBe(true)
    for (const playing of [false, true]) {
      const inactive = projectViewerSlides(toolbox, 1, playing)[0]
      expect(inactive.type === 'video' && inactive.sources).toEqual([])
      expect(inactive.type === 'video' && inactive.autoPlay).toBe(false)
    }
    const reduced = projectViewerSlides(toolbox, 0, false)[0]
    expect(reduced.type === 'video' && reduced.autoPlay).toBe(false)
  })
  it('uses one unchanged project URL and starts a fresh route session on its first slide', () => {
    const url = mosaicUrl('/gallery', toolbox)
    expect(url).toBe('/gallery/aarons-toolbox')
    expect(readMosaicLocation(url, projects, '/gallery')?.index).toBe(0)
    expect(readMosaicLocation(url, mosaicProjects, '/work')).toBeNull()
  })
  it('renders static thumbnails, accessible buttons, and endpoint navigation', () => {
    const markup = renderToStaticMarkup(
      <MosaicSlideNavigation
        media={toolbox.media}
        index={0}
        disabled={false}
        select={() => {}}
      />,
    )
    expect(markup).not.toContain('<video')
    expect(markup).not.toContain('<source')
    expect(markup).toContain(toolbox.media[0].poster)
    expect(markup.match(/aria-label="Slide /g)).toHaveLength(6)
    expect(markup).toContain('aria-current="true"')
    expect(markup).toMatch(
      /<button[^>]*disabled=""[^>]*aria-label="Previous slide"/,
    )
    const comparison = renderToStaticMarkup(
      <MosaicSlideNavigation
        media={loopio.media}
        index={1}
        disabled={false}
        select={() => {}}
      />,
    )
    expect(comparison).toContain('data-comparison-value="50"')
    expect(comparison).not.toContain('type="range"')
    expect(comparison).not.toContain('<canvas')
    expect(
      renderToStaticMarkup(
        <MosaicSlideNavigation
          media={[toolbox.media[0]]}
          index={0}
          disabled={false}
          select={() => {}}
        />,
      ),
    ).toBe('')
  })
  it('renders the reusable comparison without Mosaic markup or viewer dependencies', () => {
    const markup = renderToStaticMarkup(
      <ImageComparison
        comparison={loopio.media[0].comparison!}
        interactive
        value={23.5}
      />,
    )
    expect(markup).toContain('data-comparison-value="23.5"')
    expect(markup).toContain('step="any"')
    expect(markup).not.toContain('data-mosaic')
  })
})

describe('gesture ownership', () => {
  it('suppresses clicks after dragging or cancellation, preserving ordinary and keyboard clicks', () => {
    const guard = createSlideClickGuard()
    guard.down(1, 10, 10)
    guard.move(1, 16, 10)
    guard.end(1)
    expect(guard.click(1)).toBe(false)
    guard.down(1, 10, 10)
    guard.move(1, 17, 10)
    guard.end(1)
    expect(guard.click(1)).toBe(true)
    guard.down(1, 10, 10)
    guard.end(1, true)
    expect(guard.click(1)).toBe(true)
    guard.down(1, 10, 10)
    guard.move(1, 100, 10)
    guard.end(1)
    expect(guard.click(0)).toBe(false)
    guard.down(1, 10, 10)
    guard.end(1)
    expect(guard.click(1)).toBe(false)
  })
  function fixture(min = 0, max = 100, left = 0) {
    let captured: number | null = null
    const input = Object.assign(new EventTarget(), {
      disabled: false,
      min: String(min),
      max: String(max),
      focus: vi.fn(),
      setPointerCapture: vi.fn((id: number) => {
        captured = id
      }),
      hasPointerCapture: (id: number) => captured === id,
      releasePointerCapture: vi.fn(() => {
        captured = null
      }),
    })
    const frame = Object.assign(new EventTarget(), {
      getBoundingClientRect: vi.fn(() => ({
        width: 200,
        height: 600,
        top: 20,
        left,
      })),
    })
    const change = vi.fn()
    const destroy = bindComparisonRange(
      input as unknown as HTMLInputElement,
      frame as unknown as HTMLElement,
      () => 50,
      change,
    )
    function pointer(type: string, x = 100, id = 1) {
      const event = Object.assign(new Event(type, { cancelable: true }), {
        pointerId: id,
        clientX: x,
        clientY: 140,
        button: 0,
        isPrimary: true,
      })
      input.dispatchEvent(event)
      return event
    }
    return { input, frame, change, destroy, pointer }
  }
  it('measures once, captures divider dragging, and clamps to both endpoints', () => {
    const { pointer, input, change, frame, destroy } = fixture()
    expect(pointer('pointerdown').defaultPrevented).toBe(true)
    pointer('pointermove', 150)
    expect(change).toHaveBeenLastCalledWith(75)
    pointer('pointermove', 900)
    expect(change).toHaveBeenLastCalledWith(100)
    pointer('pointermove', -100)
    expect(change).toHaveBeenLastCalledWith(0)
    expect(frame.getBoundingClientRect).toHaveBeenCalledOnce()
    pointer('pointerup')
    expect(input.releasePointerCapture).toHaveBeenCalledOnce()
    destroy()
  })
  it('maps screen edges to image-relative bounds, including a resized viewport', () => {
    expect(comparisonInputBounds(200, 600)).toEqual({ min: -100, max: 200 })
    expect(comparisonInputBounds(200, 300)).toEqual({ min: -25, max: 125 })
    expect(comparisonInputBounds(200, 200)).toEqual({ min: 0, max: 100 })
  })
  it('drags through the image edges to both screen edges and back without a jump', () => {
    const { pointer, change, destroy } = fixture(-100, 200, 200)
    pointer('pointerdown', 300)
    pointer('pointermove', 200)
    expect(change).toHaveBeenLastCalledWith(0)
    pointer('pointermove', 100)
    expect(change).toHaveBeenLastCalledWith(-50)
    pointer('pointermove', 0)
    expect(change).toHaveBeenLastCalledWith(-100)
    pointer('pointermove', 600)
    expect(change).toHaveBeenLastCalledWith(200)
    pointer('pointermove', 300)
    expect(change).toHaveBeenLastCalledWith(50)
    destroy()
  })
  it('reaches screen endpoints even when the handle was grabbed off-centre', () => {
    for (const grab of [280, 320]) {
      const { pointer, change, destroy } = fixture(-100, 200, 200)
      pointer('pointerdown', grab)
      pointer('pointermove', 0)
      expect(change).toHaveBeenLastCalledWith(-100)
      pointer('pointermove', 600)
      expect(change).toHaveBeenLastCalledWith(200)
      destroy()
    }
  })
  it.each(['pointercancel', 'lostpointercapture', 'unmount'])(
    'releases ownership on %s without stale writes',
    reason => {
      const { pointer, input, change, destroy } = fixture()
      pointer('pointerdown')
      if (reason === 'unmount') destroy()
      else pointer(reason)
      pointer('pointermove', 160)
      expect(change).not.toHaveBeenCalled()
      expect(input.releasePointerCapture).toHaveBeenCalledOnce()
      destroy()
    },
  )
})

it('fits both closing snapshots without distortion when their aspect ratios differ', () => {
  const from = { left: 400, top: 20, width: 300, height: 600 }
  const to = { left: 100, top: 250, width: 500, height: 250 }
  const { outgoing, incoming } = viewerReturnGeometry(from, to)
  expect(outgoing.width / outgoing.height).toBe(from.width / from.height)
  expect(incoming.width / incoming.height).toBe(to.width / to.height)
  expect(outgoing.left + outgoing.width / 2).toBe(to.left + to.width / 2)
  expect(incoming.top + incoming.height / 2).toBe(from.top + from.height / 2)
  expect(outgoing.width).toBeLessThanOrEqual(to.width)
  expect(incoming.height).toBeLessThanOrEqual(from.height)
})
