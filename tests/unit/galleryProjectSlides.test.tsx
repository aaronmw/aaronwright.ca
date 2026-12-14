import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
import { MosaicSlideNavigation } from '@/components/mosaic/MosaicSlideNavigation'
import { thumbnailMarkerBox } from '@/components/mosaic/ActiveThumbnailMarker'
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
  comparisonDividerGeometry,
} from '@/components/comparison/comparisonInput'
import { ImageComparison } from '@/components/comparison/ImageComparison'
import { cursorDemoTiming } from '@/components/comparison/AfterHover'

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
    ).toEqual([
      'freshbooks-comparison',
      'freshbooks-new-invoice',
      'freshbooks-new-client',
      'freshbooks-new-expense',
      'freshbooks-shared-patterns',
    ])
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
        project.media.slice(1).every(media => media.comparison || media.description?.trim()),
      ).toBe(true)
  })
  it('keeps the cursor demo on the invoice and gives each creation slide its own notes and framing', () => {
    const project = projects.find(item => item.id === 'freshbooks')!
    const [list, invoice, client, expense] = project.media
    expect(list.comparison!.after.hover).toBeUndefined()
    expect(client.comparison!.after.hover).toBeUndefined()
    expect(expense.comparison!.after.hover).toBeUndefined()
    for (const [slide, height] of [[invoice, 1080], [client, 1335], [expense, 1109]] as const) {
      expect(slide).toMatchObject({ width: 1440, height })
      expect(slide.comparison!.before).toMatchObject({ width: 1440, height })
      expect(slide.comparison!.after).toMatchObject({ width: 1440, height: 1080 })
      for (const side of ['before', 'after'] as const) {
        expect(projectSlideNotes(project, slide, side)).toBe('')
      }
    }
    const pair = invoice.comparison!
    const hover = pair.after.hover!
    expect(hover.src).toBe('/portfolio/freshbooks-case-study/redesigned-new-invoice-hover.png')
    expect(renderToStaticMarkup(<ImageComparison comparison={pair} />)).not.toContain(hover.src)
    for (const side of ['before', 'after'] as const) {
      expect(projectSlideNotes(project, list, side)).toBeTruthy()
    }
    const { exit, repeatDelay } = cursorDemoTiming(hover.cursor)
    expect(exit).toBeCloseTo(0.65 + 0.3 + 2)
    expect(exit + 0.65 + repeatDelay).toBeCloseTo(5)
    expect(cursorDemoTiming({ ...hover.cursor, holdSeconds: 6 }).repeatDelay).toBe(0)
  })
  it('requires the entire divider to clear the image before enabling After', () => {
    const side = (x: number, skew = 0) => comparisonDividerGeometry(x, 0, 0, 4 / 3, skew).revealedSide
    expect(side(0.01)).toBeNull()
    expect(side(-1, 8)).toBeNull()
    expect(side(0)).toBe('after')
    expect(side(-10, 8)).toBe('after')
    expect(side(100)).toBe('before')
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
    const url = mosaicUrl(toolbox)
    expect(url).toBe('/work/aarons-toolbox')
    expect(readMosaicLocation(url, projects)?.index).toBe(0)
    expect(readMosaicLocation('/gallery/aarons-toolbox', projects)).toBeNull()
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
    expect(markup.match(/data-active-thumbnail-marker/g)).toHaveLength(1)
    expect(markup).toMatch(/<button[^>]* disabled=""[^>]*aria-label="Previous slide"/)
    expect(markup).toContain('aria-label="Next slide"')
    expect(markup.match(/<button[^>]* disabled=""/g)).toHaveLength(1)
    const comparison = renderToStaticMarkup(
      <MosaicSlideNavigation
        media={loopio.media}
        index={1}
        disabled={false}
        select={() => {}}
      />,
    )
    expect(comparison).toContain('aria-label="Previous slide"')
    expect(comparison).toMatch(/<button[^>]* disabled=""[^>]*aria-label="Next slide"/)
    expect(comparison.match(/<button[^>]* disabled=""/g)).toHaveLength(1)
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
  it('tracks both thumbnail edges through a partial swipe, its handoff, and its reversal', () => {
    const boxes = [{ left: 40, width: 80 }, { left: 140, width: 120 }, { left: 280, width: 60 }]
    const halfway = { left: 90, width: 100 }
    expect(thumbnailMarkerBox(boxes, 0, -400, 800)).toEqual(halfway)
    expect(thumbnailMarkerBox(boxes, 1, 400, 800)).toEqual(halfway)
    expect(thumbnailMarkerBox(boxes, 0, -200, 800)).toEqual({ left: 65, width: 90 })
    expect(thumbnailMarkerBox(boxes, 0, 0, 800)).toEqual(boxes[0])
    expect(thumbnailMarkerBox(boxes, 2, 0, 800)).toEqual(boxes[2])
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
    guard.down(1, 10, 10)
    guard.down(2, 20, 20, false)
    guard.end(2)
    guard.end(1)
    expect(guard.click(1)).toBe(true)
    expect(guard.click(0)).toBe(false)
  })
  function fixture(
    min = 0,
    max = 100,
    left = 0,
    tilt?: Parameters<typeof bindComparisonRange>[4],
    initialValue = 50,
  ) {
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
      closest: () => null,
      getBoundingClientRect: vi.fn(() => ({
        width: 200,
        height: 600,
        top: 20,
        left,
      })),
    })
    const change = vi.fn()
    const controls = new EventTarget()
    const destroy = bindComparisonRange(
      input as unknown as HTMLInputElement,
      frame as unknown as HTMLElement,
      () => initialValue,
      change,
      tilt,
      controls as unknown as HTMLElement,
    )
    function pointer(
      type: string, x = 100, pointerType = 'touch',
      target = type === 'pointerdown' ? controls : input,
    ) {
      const event = Object.assign(new Event(type, { cancelable: true }), {
        pointerId: 1,
        pointerType,
        clientX: x,
        clientY: 140,
        button: 0,
        isPrimary: true,
      })
      target.dispatchEvent(event)
      return event
    }
    return { input, frame, change, destroy, pointer }
  }
  it('eases from the current split to a moving mouse, then tracks directly until release', () => {
    vi.useFakeTimers()
    try {
      vi.stubGlobal('matchMedia', () => ({ matches: false }))
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
        setTimeout(() => callback(performance.now()), 16))
      vi.stubGlobal('cancelAnimationFrame', clearTimeout)
      const { pointer, frame, change, destroy } = fixture(0, 100, 20)
      expect(pointer('pointerdown', 200, 'touch', frame).defaultPrevented).toBe(false)
      expect(pointer('pointerdown', 200, 'mouse', frame).defaultPrevented).toBe(true)
      vi.advanceTimersByTime(32)
      expect(change.mock.lastCall![0]).toBeGreaterThan(50)
      expect(change.mock.lastCall![0]).toBeLessThan(90)
      pointer('pointermove', 60, 'mouse')
      vi.runAllTimers()
      expect(change).toHaveBeenLastCalledWith(20)
      pointer('pointermove', 170, 'mouse')
      expect(change).toHaveBeenLastCalledWith(75)
      pointer('pointerup', 170, 'mouse')
      pointer('pointermove', 200, 'mouse')
      expect(change).toHaveBeenLastCalledWith(75)

      // A quick click still selects its position and leaves no pickup in flight.
      pointer('pointerdown', 80, 'mouse', frame)
      pointer('pointerup', 80, 'mouse')
      expect(change).toHaveBeenLastCalledWith(30)
      expect(vi.getTimerCount()).toBe(0)
      destroy()
    } finally {
      vi.useRealTimers()
    }
  })
  it('positions the divider on mouse press immediately with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { pointer, frame, change, destroy } = fixture()
    pointer('pointerdown', 10, 'mouse', frame)
    expect(change).toHaveBeenLastCalledWith(5)
    destroy()
  })
  it.each([-5, 105])('keeps fullscreen clicks and picks up a drag from a fully revealed image at %s', start => {
    vi.useFakeTimers()
    try {
      vi.stubGlobal('matchMedia', () => ({ matches: false }))
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
        setTimeout(() => callback(performance.now()), 16))
      vi.stubGlobal('cancelAnimationFrame', clearTimeout)
      const { pointer, frame, input, change, destroy } = fixture(-10, 110, 0, undefined, start)
      // A press on the invoice hover region still belongs to its fullscreen button.
      const button = Object.assign(frame, { closest: () => frame, setPointerCapture: vi.fn() })
      expect(pointer('pointerdown', 100, 'touch', button).defaultPrevented).toBe(false)
      expect(button.setPointerCapture).not.toHaveBeenCalled()
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        expect(pointer('pointerdown', 100, 'mouse', button).defaultPrevented).toBe(false)
        pointer('pointermove', 106, 'mouse', button)
        pointer(end, 106, 'mouse', button)
        pointer('pointermove', 140, 'mouse', button)
      }
      expect(input.setPointerCapture).not.toHaveBeenCalled()
      expect(change).not.toHaveBeenCalled()
      pointer('pointerdown', 100, 'mouse', button)
      pointer('pointermove', 110, 'mouse', button)
      expect(input.setPointerCapture).toHaveBeenCalledWith(1)
      pointer('lostpointercapture', 110, 'mouse', button)
      vi.advanceTimersByTime(32)
      expect(change.mock.lastCall![0]).toBeGreaterThan(Math.min(start, 55))
      expect(change.mock.lastCall![0]).toBeLessThan(Math.max(start, 55))
      pointer('pointermove', 140, 'mouse')
      vi.runAllTimers()
      expect(change).toHaveBeenLastCalledWith(70)
      pointer('pointermove', 80, 'mouse')
      expect(change).toHaveBeenLastCalledWith(40)
      pointer('pointerup', 80, 'mouse')
      destroy()
    } finally {
      vi.useRealTimers()
    }
  })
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
  it.each([0.5, 2])('eases the angle and drag lean to vertical at either image edge for ratio %s', ratio => {
    for (const angle of [-60, -45, 0, 45, 60]) {
      for (const lean of [-6, 0, 6]) {
        const at = (value: number) => comparisonDividerGeometry(value, angle, lean, ratio)
        const full = lean - angle
        expect(at(50).skew).toBe(full)
        expect(at(50).revealed).toBeCloseTo(50)
        for (const x of [10, 25, 40]) {
          const left = at(x)
          expect(left.center).toBe(x)
          expect(left.skew).toBeCloseTo(at(100 - x).skew)
          expect(Math.abs(left.skew)).toBeLessThanOrEqual(Math.abs(at(x + 5).skew))
        }
        expect(at(25).skew).toBeCloseTo(full / 2)
        for (const x of [-20, 0, 100, 120]) {
          expect(at(x)).toMatchObject({ center: x, skew: 0, slope: 0, edgeOffset: 0, revealed: x <= 0 ? 0 : 100 })
        }
      }
    }
  })
  it('reports visible area when a tapered diagonal crosses the image boundary', () => {
    const left = comparisonDividerGeometry(25, -60, 0, 0.5)
    const right = comparisonDividerGeometry(75, 60, 0, 0.5)
    expect(left.revealed).toBeGreaterThan(25)
    expect(left.revealed + right.revealed).toBeCloseTo(100)
  })
  it('moves the centre one pixel per pixel dragged through the image and into the margin', () => {
    const { pointer, input, change, destroy } = fixture(-12.5, 112.5, 25)
    pointer('pointerdown', 125)
    expect(input.setPointerCapture).toHaveBeenCalledWith(1)
    pointer('pointermove', 175)
    expect(change).toHaveBeenLastCalledWith(75)
    pointer('pointermove', 225)
    expect(change).toHaveBeenLastCalledWith(100)
    pointer('pointermove', 250)
    expect(change).toHaveBeenLastCalledWith(112.5)
    pointer('pointerup')
    destroy()
  })
  it('maps screen edges to image-relative bounds, including a resized viewport', () => {
    expect(comparisonInputBounds(200, 600)).toEqual({ min: -100, max: 200 })
    expect(comparisonInputBounds(200, 300)).toEqual({ min: -25, max: 125 })
    expect(comparisonInputBounds(200, 200)).toEqual({ min: 0, max: 100 })
  })
  it('leans with horizontal drag speed and straightens at the selected position', () => {
    let now = 0
    let nextFrame: FrameRequestCallback | undefined
    vi.stubGlobal('performance', { now: () => now })
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      nextFrame = callback
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {
      nextFrame = undefined
    })
    const reduced = Object.assign(new EventTarget(), { matches: false })
    vi.stubGlobal('matchMedia', () => reduced)
    const tilt = vi.fn<(angle: number) => void>()
    const { pointer, change, destroy } = fixture(0, 100, 0, {
      max: 6,
      change: tilt,
    })
    function advance(frames: number) {
      for (let i = 0; i < frames; i++) {
        now += 16
        nextFrame?.(now)
      }
    }
    pointer('pointerdown')
    for (let x = 101; x <= 120; x++) {
      pointer('pointermove', x)
      advance(1)
    }
    expect(change).toHaveBeenLastCalledWith(60)
    const slow = tilt.mock.lastCall![0]
    expect(slow).toBeLessThan(0)
    advance(60)
    expect(tilt).toHaveBeenLastCalledWith(0)
    pointer('pointermove', 140)
    advance(1)
    expect(tilt.mock.lastCall![0]).toBeLessThan(slow)
    pointer('pointermove', 60)
    advance(2)
    expect(tilt.mock.lastCall![0]).toBeGreaterThan(0)
    expect(tilt.mock.calls.every(([angle]) => Math.abs(angle) <= 6)).toBe(true)
    pointer('pointerup')
    advance(60)
    expect(change).toHaveBeenLastCalledWith(30)
    expect(tilt).toHaveBeenLastCalledWith(0)
    expect(nextFrame).toBeUndefined()
    reduced.matches = true
    reduced.dispatchEvent(new Event('change'))
    pointer('pointerdown')
    pointer('pointermove', 140)
    expect(change).toHaveBeenLastCalledWith(70)
    expect(nextFrame).toBeUndefined()
    destroy()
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
