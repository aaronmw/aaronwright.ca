import { afterEach, expect, it, vi } from 'vitest'
vi.hoisted(() => {
  vi.stubGlobal('window', {})
})
import {
  blurbMotionGeometry,
  createBlurbMotion,
  createBlurbTimeline,
  type BlurbMotionElements,
} from '@/components/mosaic/blurbMotion'
import {
  createRectangleTimeline,
  rectangleCornerOrder,
  rectanglePaths,
} from '@/components/mosaic/rectangleMotion'
import { gsap } from '@/components/mosaic/motion'
import { MotionElement, motionInk } from './mosaicMotionFixture'
import { galleryBlurbPaths } from '@/components/mosaic/galleryBlurbMotion'
import {
  prepareNotesClose,
  type NotesPresentation,
} from '@/components/mosaic/notesPresentation'

const disposals: (() => void)[] = []
afterEach(() => {
  disposals.splice(0).forEach(dispose => dispose())
  gsap.globalTimeline.clear()
  gsap.ticker.sleep()
  vi.unstubAllGlobals()
})

function fixture(
  reduced = false,
  intro = false,
  presentation: NotesPresentation = 'default',
  edge = 'left',
) {
  const media = Object.assign(new EventTarget(), { matches: reduced })
  const window = new EventTarget()
  vi.stubGlobal('window', window)
  vi.stubGlobal('matchMedia', () => media)
  vi.stubGlobal('getComputedStyle', () => ({
    borderTopWidth: '6px',
    backgroundColor: 'rgb(255, 42, 0)',
  }))
  const disconnect = vi.fn()
  let resized: ResizeObserverCallback = () => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        resized = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const elements = {
    ...motionInk(),
    layer: new MotionElement({ left: 0, top: 0, width: 1920, height: 1080 }),
    panel: new MotionElement(),
    content: new MotionElement(),
    toggle: new MotionElement({ left: 30, top: 1020, width: 30, height: 30 }),
    anchor: new MotionElement({ left: 30, top: 1020, width: 30, height: 30 }),
  }
  // Model fixed CSS heights and bottom attachment without a browser. Natural
  // copy size remains independent from the animated panel's scroll viewport.
  const panelStyle = elements.panel.style as typeof elements.panel.style & {
    height: string
  }
  panelStyle.height = ''
  const removeProperty = panelStyle.removeProperty.bind(panelStyle)
  panelStyle.removeProperty = name => {
    if (name === 'height') panelStyle.height = ''
    removeProperty(name)
  }
  const readBounds = elements.panel.getBoundingClientRect
  const measure = vi
    .spyOn(elements.panel, 'getBoundingClientRect')
    .mockImplementation(() => {
      const rect = readBounds()
      const height = parseFloat(panelStyle.height) || rect.height
      return { ...rect, height, top: rect.bottom - height }
    })
  const complete = vi.fn(),
    moving = vi.fn()
  elements.layer.dataset.horizontal = edge
  const motion = createBlurbMotion(elements as unknown as BlurbMotionElements, {
    intro,
    expanded: true,
    presentation,
    onMoving: moving,
    onSettled: complete,
  })
  disposals.push(motion.dispose)
  function notifyResize(height = elements.panel.bounds.height, copy = true) {
    elements.panel.bounds.height = height
    elements.panel.bounds.top = 940 - height
    resized(
      [
        {
          target: copy ? elements.content : elements.panel,
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    )
  }
  return {
    elements,
    complete,
    moving,
    motion,
    window,
    media,
    disconnect,
    panelStyle,
    notifyResize,
    measure,
  }
}

it('eases Gallery copy resizing without replaying the entrance or reading layout every frame', () => {
  const { motion, elements, panelStyle, notifyResize, complete, measure } =
    fixture(false, false, 'gallery')
  complete.mockClear()
  notifyResize(400)
  const tween = gsap.getTweensOf(panelStyle)[0].pause()
  expect(tween.duration()).toBeCloseTo(0.24)
  expect(parseFloat(panelStyle.height)).toBe(240)
  const reads = measure.mock.calls.length
  tween.progress(0.5)
  expect(parseFloat(panelStyle.height)).toBeGreaterThan(240)
  expect(parseFloat(panelStyle.height)).toBeLessThan(320) // ease-in, not linear
  notifyResize(400, false) // Our own height change must not rebuild the ink.
  tween.progress(0.75)
  expect(measure).toHaveBeenCalledTimes(reads)
  expect(complete).not.toHaveBeenCalled()
  expect(motion.timeline.progress()).toBe(1)
  expect(elements.panel.opacity).toBe(1)
  tween.progress(1)
  expect(panelStyle.height).toBe('')
  notifyResize(200)
  const shrink = gsap.getTweensOf(panelStyle)[0].pause()
  expect(parseFloat(panelStyle.height)).toBe(400)
  shrink.progress(0.5)
  expect(parseFloat(panelStyle.height)).toBeGreaterThan(200)
  expect(parseFloat(panelStyle.height)).toBeLessThan(400)
})

it('retargets rapid copy changes from the current rendered height', () => {
  const { panelStyle, notifyResize } = fixture(false, false, 'gallery')
  notifyResize(400)
  const first = gsap.getTweensOf(panelStyle)[0].pause().progress(0.5)
  const current = panelStyle.height
  notifyResize(180)
  expect(first.parent).toBeNull()
  expect(panelStyle.height).toBe(current)
  gsap.getTweensOf(panelStyle)[0].pause().progress(1)
  expect(panelStyle.height).toBe('')
})

it('freezes a resizing panel for exit and resumes its natural size after reversing', async () => {
  const { motion, elements, panelStyle, notifyResize } = fixture(
    false,
    false,
    'gallery',
  )
  notifyResize(400)
  const sizing = gsap.getTweensOf(panelStyle)[0].pause().progress(0.5)
  const height = parseFloat(panelStyle.height)
  const abort = new AbortController()
  const pending = motion.prepareExit(abort.signal)
  expect(sizing.parent).toBeNull()
  expect(parseFloat(panelStyle.height)).toBe(height)
  motion.timeline.pause().seek('filled')
  expect(elements.shape.getAttribute('d')).toBe(
    galleryBlurbPaths(480, height, 'left').open[0],
  )
  abort.abort()
  await pending
  motion.setExpanded(true)
  motion.timeline.pause().progress(1, false)
  expect(gsap.getTweensOf(panelStyle)).toHaveLength(1)
  gsap.getTweensOf(panelStyle)[0].pause().progress(1)
  expect(panelStyle.height).toBe('')
})

it.each(['resize', 'reduced', 'dispose'] as const)(
  'cancels Gallery size tweens on %s',
  event => {
    const { motion, panelStyle, notifyResize, window, media } = fixture(
      false,
      false,
      'gallery',
    )
    notifyResize(400)
    const sizing = gsap.getTweensOf(panelStyle)[0].pause().progress(0.5)
    if (event === 'resize') window.dispatchEvent(new Event('resize'))
    else if (event === 'reduced') {
      media.matches = true
      media.dispatchEvent(new Event('change'))
    } else motion.dispose()
    expect(sizing.parent).toBeNull()
    expect(panelStyle.height).toBe('')
  },
)

it('keeps Work resizing and reduced-motion Gallery resizing immediate', () => {
  for (const [presentation, reduced] of [
    ['default', false],
    ['gallery', true],
  ] as const) {
    const { panelStyle, notifyResize, motion } = fixture(
      reduced,
      false,
      presentation,
    )
    notifyResize(400)
    expect(gsap.getTweensOf(panelStyle)).toHaveLength(0)
    expect(panelStyle.height).toBe('')
    expect(motion.timeline.progress()).toBe(1)
  }
})

it.each(['left', 'right'] as const)(
  'expands Gallery Notes from the %s edge at their final height, then reveals content',
  edge => {
    const { elements, motion } = fixture(false, true, 'gallery', edge)
    const timeline = motion.timeline.pause()
    const paths = galleryBlurbPaths(480, 240, edge)
    expect(paths.closed[0]).toBe(
      edge === 'left'
        ? 'M 0 0 L 0 0 L 0 240 L 0 240 Z'
        : 'M 480 0 L 480 0 L 480 240 L 480 240 Z',
    )
    expect(timeline.timeScale()).toBe(1)
    expect(timeline.labels.filled).toBeCloseTo(0.36)
    expect(timeline.duration()).toBeCloseTo(0.6)
    timeline.seek(0.18)
    const halfway = elements.shape.getAttribute('d')
    const coordinates = halfway!.match(/-?\d+(?:\.\d+)?/g)!.map(Number)
    expect(coordinates.filter((_value, index) => index % 2)).toEqual([
      0, 0, 240, 240,
    ])
    const width = coordinates[2] - coordinates[0]
    expect(width).toBeGreaterThan(0)
    expect(width).toBeLessThan(480)
    expect(elements.panel.opacity).toBe(0)
    expect(elements.paint.getAttribute('fill-opacity')).toBe('1')
    expect(elements.stroke.getAttribute('stroke-width')).toBe('0')
    timeline.seek('filled')
    expect(elements.shape.getAttribute('d')).toBe(paths.open[0])
    expect(elements.panel.opacity).toBe(0)
    timeline.seek(0.48)
    expect(elements.panel.opacity).toBeGreaterThan(0)
    expect(elements.panel.opacity).toBeLessThan(1)
    timeline.seek('content')
    expect(elements.panel.opacity).toBe(1)
    motion.setExpanded(false)
    timeline.pause().seek('filled')
    expect(elements.panel.opacity).toBe(0)
    expect(elements.shape.getAttribute('d')).toBe(paths.open[0])
    timeline.seek(0.18)
    expect(elements.shape.getAttribute('d')).toBe(halfway)
  },
)

it('waits for Notes to finish reversing before preparing the media return', async () => {
  const { motion } = fixture(false, false, 'gallery')
  const media = vi.fn()
  const pending = prepareNotesClose(new AbortController().signal, motion, media)
  motion.timeline.pause().time(0.3)
  await Promise.resolve()
  expect(media).not.toHaveBeenCalled()
  motion.timeline.time(0, false)
  await pending
  expect(media).toHaveBeenCalledOnce()
  expect(motion.timeline.progress()).toBe(0)
})

it.each(['abort-first', 'resume-first'] as const)(
  'preserves the playhead when history interrupts Notes exit: %s',
  order => {
    const { motion, complete } = fixture(false, false, 'gallery')
    const abort = new AbortController()
    const media = vi.fn()
    const pending = prepareNotesClose(abort.signal, motion, media)
    motion.timeline.pause().progress(0.45)
    const time = motion.timeline.time()
    complete.mockClear()
    if (order === 'resume-first') motion.setExpanded(true)
    abort.abort()
    if (order === 'abort-first') motion.setExpanded(true)
    expect(motion.timeline.time()).toBe(time)
    expect(motion.timeline.reversed()).toBe(false)
    expect(motion.timeline.paused()).toBe(false)
    expect(complete).not.toHaveBeenCalled()
    return pending.then(() => expect(media).not.toHaveBeenCalled())
  },
)

it('adds no close delay for collapsed Notes or reduced motion', async () => {
  for (const reduced of [false, true]) {
    const { motion } = fixture(reduced, false, 'gallery')
    if (!reduced) {
      motion.setExpanded(false)
      motion.timeline.pause().time(0, false)
    }
    const media = vi.fn()
    await prepareNotesClose(new AbortController().signal, motion, media)
    expect(media).toHaveBeenCalledOnce()
    expect(motion.timeline.progress()).toBe(0)
  }
})

it('settles new Gallery geometry and releases an interrupted exit on disposal', async () => {
  const { motion, elements, window } = fixture(false, true, 'gallery')
  motion.timeline.pause().progress(0.4)
  elements.panel.bounds.height = 300
  elements.layer.dataset.horizontal = 'right'
  window.dispatchEvent(new Event('resize'))
  expect(motion.timeline.progress()).toBe(1)
  expect(elements.shape.getAttribute('d')).toBe(
    galleryBlurbPaths(480, 300, 'right').open[0],
  )
  const pending = motion.prepareExit(new AbortController().signal)
  motion.dispose()
  await pending
  expect(motion.timeline.parent).toBeNull()
})

it('reads browser-style rectangle accessors instead of spreading away dimensions', () => {
  class BrowserRect {
    get left() {
      return 30
    }
    get top() {
      return 80
    }
    get width() {
      return 480
    }
    get height() {
      return 240
    }
  }
  const panel = new BrowserRect()
  expect({ ...panel }).toEqual({})
  const geometry = blurbMotionGeometry(
    panel,
    { left: 30, top: 276, width: 44, height: 44 },
    6,
  )
  expect(rectanglePaths(geometry)[0]).toEqual([
    'M 0 234 L 6 234 L 6 240 L 0 240 Z',
    'M 0 234 L 6 234 L 6 240 L 0 240 Z',
    'M 0 0 L 6 234 L 6 240 L 0 240 Z',
    'M 0 0 L 480 0 L 6 240 L 0 240 Z',
    'M 0 0 L 480 0 L 480 240 L 0 240 Z',
  ])
})

it('lands at the panel bottom-left from the fixed button for all six placements', () => {
  const button = { left: 30, top: 1020, width: 30, height: 30 }
  for (const left of [30, 720, 1410])
    for (const top of [80, 750]) {
      const panel = { left, top, width: 480, height: 240 }
      const geometry = blurbMotionGeometry(panel, button, 6)
      expect(rectangleCornerOrder(geometry)).toEqual([3, 0, 1, 2])
      const paths = rectanglePaths(geometry)[0]
      const x = button.left - panel.left,
        y = button.top - panel.top
      expect(geometry.buttonPaths[0]).toBe(
        `M ${x + 12} ${y + 12} L ${x + 18} ${y + 12} L ${x + 18} ${y + 18} L ${x + 12} ${y + 18} Z`,
      )
      expect(paths[0]).toBe('M 0 234 L 6 234 L 6 240 L 0 240 Z')
      expect(paths[4]).toBe('M 0 0 L 480 0 L 480 240 L 0 240 Z')
      expect(geometry.center.x + panel.left).toBe(panel.left + 3)
      expect(geometry.center.y + panel.top).toBe(panel.top + panel.height - 3)
    }
})

it('moves a rigid stroke-sized square before unfolding and retraces it on close', () => {
  const ink = motionInk(),
    panel = new MotionElement()
  const geometry = blurbMotionGeometry(
    panel.bounds,
    { left: 30, top: 1020, width: 30, height: 30 },
    6,
  )
  const timeline = createBlurbTimeline(
    ink,
    panel as unknown as HTMLElement,
    geometry,
    'red',
  )
  const points = () =>
    ink.shape
      .getAttribute('d')!
      .match(/-?\d+(?:\.\d+)?/g)!
      .map(Number)
  for (const fraction of [0.25, 0.5, 0.75]) {
    timeline.time(timeline.labels.pixel * fraction)
    const [
      left,
      top,
      right,
      rightTop,
      bottomRight,
      bottom,
      bottomLeft,
      leftBottom,
    ] = points()
    expect(right - left).toBeCloseTo(6)
    expect(bottom - top).toBeCloseTo(6)
    expect(rightTop).toBe(top)
    expect(bottomRight).toBe(right)
    expect(bottomLeft).toBe(left)
    expect(leftBottom).toBe(bottom)
    expect(bottom).toBeGreaterThan(240)
  }
  timeline.seek('pixel')
  expect(ink.shape.getAttribute('d')).toBe('M 0 234 L 6 234 L 6 240 L 0 240 Z')
  timeline.time(timeline.labels.pixel + 0.07)
  expect(points().slice(6)).toEqual([0, 240])
  expect(points().slice(2, 6)).toEqual([6, 234, 6, 240])
  timeline.progress(1).reverse().pause().seek('pixel')
  expect(ink.shape.getAttribute('d')).toBe('M 0 234 L 6 234 L 6 240 L 0 240 Z')
  timeline.time(timeline.labels.pixel / 2)
  expect(points()[2] - points()[0]).toBeCloseTo(6)
  expect(points()[5] - points()[1]).toBeCloseTo(6)
})

it('grows one corner at a time and keeps full strokes through the red fill', () => {
  const ink = motionInk()
  const geometry = { width: 480, height: 240, pixel: 6 }
  const paths = rectanglePaths(geometry)
  const timeline = createRectangleTimeline(ink, geometry)
  for (let step = 1; step <= 4; step++) {
    timeline.time(step * 0.045)
    expect(ink.shape.getAttribute('d')).toBe(paths[0][step])
    expect(Number(ink.stroke.getAttribute('stroke-width'))).toBe(12)
  }
  timeline.seek('filled')
  expect(Number(ink.paint.getAttribute('fill-opacity'))).toBe(1)
  expect(Number(ink.stroke.getAttribute('stroke-width'))).toBe(12)
  timeline.reverse().pause().time(0.09)
  expect(ink.shape.getAttribute('d')).toBe(paths[0][2])
})

it('reveals notes above solid ink and retraces the same paths on reversal', () => {
  const ink = motionInk(),
    panel = new MotionElement()
  const geometry = blurbMotionGeometry(
    panel.bounds,
    { left: 30, top: 896, width: 44, height: 44 },
    6,
  )
  const timeline = createBlurbTimeline(
    ink,
    panel as unknown as HTMLElement,
    geometry,
    'black',
  )
  timeline.seek('filled')
  expect(panel.opacity).toBe(0)
  expect(Number(ink.paint.getAttribute('fill-opacity'))).toBe(1)
  expect(Number(ink.stroke.getAttribute('stroke-width'))).toBe(12)
  timeline.time(timeline.labels.filled + 0.12)
  expect(panel.opacity).toBeGreaterThan(0)
  expect(panel.opacity).toBeLessThan(1)
  expect(Number(ink.svg.getAttribute('opacity'))).toBe(1)
  expect(Number(ink.stroke.getAttribute('stroke-width'))).toBe(12)
  timeline.progress(1)
  expect(panel.opacity).toBe(1)
  timeline.time(timeline.labels.pixel + 0.07)
  const path = ink.shape.getAttribute('d'),
    time = timeline.time()
  timeline.reverse()
  expect(timeline.time()).toBe(time)
  expect(ink.shape.getAttribute('d')).toBe(path)
  timeline.pause().seek('pixel')
  expect(ink.shape.getAttribute('d')).toBe(rectanglePaths(geometry)[0][0])
  timeline.progress(0)
  expect(ink.shape.getAttribute('d')).toBe(geometry.buttonPaths[0])
})

it('opens from the fixed button and allows immediate reversal during the first reveal', () => {
  const { motion, complete, elements } = fixture(false, true)
  expect(motion.timeline.paused()).toBe(false)
  expect(motion.timeline.time()).toBe(0)
  expect(elements.layer.dataset.controlsReady).toBe('')
  expect(elements.travel.getAttribute('transform')).toBe('translate(0 0)')
  motion.timeline.pause().time(motion.timeline.labels.pixel + 0.07)
  const time = motion.timeline.time(),
    path = elements.shape.getAttribute('d')
  expect(complete).not.toHaveBeenCalled()
  motion.setExpanded(false)
  expect(motion.timeline.time()).toBe(time)
  expect(elements.shape.getAttribute('d')).toBe(path)
  motion.timeline.pause().progress(0, false)
  expect(complete).toHaveBeenLastCalledWith(false)
  expect(elements.shape.getAttribute('d')).toBe(
    'M 12 332 L 18 332 L 18 338 L 12 338 Z',
  )
  expect(elements.layer.dataset.controlsReady).toBe('')
})

it.each([true, false])(
  'keeps the outline visible throughout closing after intro=%s',
  intro => {
    const { motion, elements } = fixture(false, intro)
    const timeline = motion.timeline
    timeline.pause().progress(1, false)
    motion.setExpanded(false)
    timeline.pause()
    expect(motion.timeline).toBe(timeline)
    expect(timeline.reversed()).toBe(true)
    timeline.time(timeline.labels.filled + 0.12)
    expect(Number(elements.svg.getAttribute('opacity'))).toBe(1)
    expect(Number(elements.stroke.getAttribute('stroke-width'))).toBe(12)
    for (const time of [
      timeline.labels.filled - 0.01,
      timeline.labels.pixel + 0.07,
    ]) {
      timeline.time(time)
      expect(elements.panel.opacity).toBe(0)
      expect(Number(elements.svg.getAttribute('opacity'))).toBe(1)
    }
    timeline.progress(0, false)
    expect(Number(elements.svg.getAttribute('opacity'))).toBe(0)
  },
)

it('repeated toggles preserve the playhead, prescribed corners, and the fixed control', () => {
  const { motion, elements, complete } = fixture()
  const timeline = motion.timeline
  const position = { ...elements.layer.style.values }
  const random = vi.spyOn(Math, 'random')
  complete.mockClear()
  motion.setExpanded(false)
  timeline.pause().time(timeline.labels.pixel + 0.07)
  const path = elements.shape.getAttribute('d'),
    time = timeline.time()
  for (const expanded of [true, false, true, false]) {
    motion.setExpanded(expanded)
    timeline.pause()
    expect(timeline.time()).toBe(time)
    expect(elements.shape.getAttribute('d')).toBe(path)
    expect(elements.layer.style.values).toEqual(position)
    expect(elements.layer.dataset.controlsReady).toBe('')
  }
  expect(random).not.toHaveBeenCalled()
  timeline.progress(0, false)
  expect(complete).toHaveBeenLastCalledWith(false)
  expect(elements.layer.style.values).toEqual(position)
  expect(elements.shape.getAttribute('d')).toBe(
    'M 12 332 L 18 332 L 18 338 L 12 338 Z',
  )
  motion.setExpanded(true)
  expect(motion.timeline).toBe(timeline)
  timeline.pause().timeScale(0.2).progress(0.5)
  expect(timeline.timeScale()).toBe(0.2)
  timeline.progress(1, false)
  expect(complete).toHaveBeenLastCalledWith(true)
  expect(elements.layer.style.values).toEqual(position)
  expect(elements.toggle.bounds).toEqual({
    left: 30,
    top: 1020,
    width: 30,
    height: 30,
  })
})

it('keeps the reveal visible until React commits the settled state', () => {
  const { motion, elements, complete } = fixture()
  motion.setExpanded(false)
  motion.timeline.pause().progress(0, false)
  // React has rendered the collapsed endpoint, then the opening transition.
  elements.layer.dataset.collapsed = 'true'
  elements.layer.dataset.animating = 'true'
  motion.setExpanded(true)
  motion.timeline.pause().progress(1, false)
  expect(complete).toHaveBeenLastCalledWith(true)
  expect(elements.panel.opacity).toBe(1)
  expect(elements.svg.getAttribute('opacity')).toBe('0')
  // A queued React commit still has data-collapsed. The animation override
  // must survive until that same commit removes both attributes together.
  expect(elements.layer.dataset.collapsed).toBe('true')
  expect(elements.layer.dataset.animating).toBe('true')
})

it('settles resize and reduced-motion changes to the latest requested endpoint', () => {
  const { motion, elements, window, media, complete } = fixture()
  motion.setExpanded(false)
  motion.timeline.pause().progress(0.4)
  elements.panel.bounds.width = 400
  window.dispatchEvent(new Event('resize'))
  expect(complete).toHaveBeenLastCalledWith(false)
  expect(motion.timeline.progress()).toBe(0)
  expect(elements.layer.dataset.animating).toBeUndefined()
  motion.setExpanded(true)
  motion.timeline.pause().progress(0.3)
  media.matches = true
  media.dispatchEvent(new Event('change'))
  expect(complete).toHaveBeenLastCalledWith(true)
  expect(motion.timeline.progress()).toBe(1)
  expect(elements.panel.style.opacity).toBe('1')
})

it('skips reduced motion and cleans up tweens, observers, controls, and obsolete callbacks', () => {
  const { motion, elements, complete, window, disconnect } = fixture(true, true)
  expect(complete).toHaveBeenCalledExactlyOnceWith(true)
  expect(motion.timeline.paused()).toBe(true)
  complete.mockClear()
  motion.dispose()
  window.dispatchEvent(new Event('resize'))
  motion.setExpanded(false)
  expect(disconnect).toHaveBeenCalled()
  expect(motion.timeline.parent).toBeNull()
  expect(elements.layer.dataset.controlsReady).toBeUndefined()
  expect(elements.layer.style.values).toEqual({})
  expect(complete).not.toHaveBeenCalled()
})
