import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createGalleryCarousel } from '@/components/gallery/createGalleryCarousel'

class Viewport extends EventTarget {
  clientWidth = 400
  scrollWidth = 922
  scrollLeft = 0
  deferSmooth = false
  dataset: Record<string, string> = {}
  firstElementChild = {}
  captures = new Set<number>()
  querySelectorAll = () => [
    { offsetLeft: 100, offsetWidth: 200 },
    { offsetLeft: 336, offsetWidth: 300 },
    { offsetLeft: 672, offsetWidth: 100 },
  ]
  scrollTo = vi.fn(
    ({ left, behavior }: { left: number; behavior: ScrollBehavior }) => {
      if (this.deferSmooth && behavior === 'smooth') return
      this.scrollLeft = left
      this.dispatchEvent(new Event('scroll'))
    },
  )
  setPointerCapture = (id: number) => {
    this.captures.add(id)
  }
  hasPointerCapture = (id: number) => this.captures.has(id)
  releasePointerCapture = (id: number) => {
    this.captures.delete(id)
    this.dispatchEvent(event('lostpointercapture', { pointerId: id }))
  }
}
function event(type: string, values: Record<string, unknown>) {
  return Object.assign(new Event(type, { cancelable: true }), values)
}
const disconnect = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) =>
    setTimeout(callback, 16),
  )
  vi.stubGlobal('cancelAnimationFrame', clearTimeout)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect = disconnect
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
function setup() {
  const viewport = new Viewport()
  const onChange = vi.fn()
  const onDragStart = vi.fn()
  let locked = false
  const controller = createGalleryCarousel(viewport as unknown as HTMLElement, {
    count: 3,
    locked: () => locked,
    onChange,
    onDragStart,
  })
  return {
    viewport,
    controller,
    onChange,
    onDragStart,
    lock: () => {
      locked = true
    },
  }
}

it('snaps a real drag and suppresses its click even when capture is lost synchronously', () => {
  const { viewport, controller, onDragStart } = setup()
  viewport.dispatchEvent(
    event('pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      clientX: 350,
    }),
  )
  window.dispatchEvent(event('pointermove', { pointerId: 1, clientX: 65 }))
  expect(viewport.scrollLeft).toBe(285)
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 285,
    behavior: 'instant',
  })
  expect(viewport.hasPointerCapture(1)).toBe(true)
  window.dispatchEvent(event('pointerup', { pointerId: 1 }))
  expect(viewport.hasPointerCapture(1)).toBe(false)
  expect(viewport.dataset.dragging).toBeUndefined()
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 286,
    behavior: 'smooth',
  })
  expect(onDragStart).toHaveBeenCalledTimes(1)
  const click = event('click', { detail: 1 })
  viewport.dispatchEvent(click)
  expect(click.defaultPrevented).toBe(true)
  controller.destroy()
  expect(vi.getTimerCount()).toBe(0)
})

it('keeps snapping disabled until the smooth drag settle reaches its destination', async () => {
  const { viewport, controller } = setup()
  viewport.deferSmooth = true
  viewport.dispatchEvent(
    event('pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      clientX: 350,
    }),
  )
  window.dispatchEvent(event('pointermove', { pointerId: 1, clientX: 130 }))
  window.dispatchEvent(event('pointerup', { pointerId: 1 }))
  expect(viewport.scrollLeft).toBe(220)
  expect(viewport.dataset.dragging).toBeUndefined()
  expect(viewport.dataset.scrolling).toBe('true')
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 286,
    behavior: 'smooth',
  })
  viewport.scrollLeft = 250
  viewport.dispatchEvent(new Event('scroll'))
  await vi.advanceTimersByTimeAsync(16)
  expect(viewport.dataset.scrolling).toBe('true')
  viewport.scrollLeft = 286
  viewport.dispatchEvent(new Event('scroll'))
  await vi.advanceTimersByTimeAsync(16)
  expect(viewport.dataset.scrolling).toBeUndefined()
  controller.destroy()
})

it('accumulates wheel input while animation is in flight and settles toward the requested position', async () => {
  const { viewport, controller } = setup()
  viewport.deferSmooth = true
  for (let index = 0; index < 3; index++)
    viewport.dispatchEvent(
      event('wheel', { deltaX: 0, deltaY: 100, deltaMode: 0 }),
    )
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 300,
    behavior: 'smooth',
  })
  expect(viewport.scrollLeft).toBe(0)
  await vi.advanceTimersByTimeAsync(140)
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 286,
    behavior: 'smooth',
  })
  expect(viewport.dataset.scrolling).toBe('true')
  controller.destroy()
  expect(vi.getTimerCount()).toBe(0)
})

it('smooths navigation and visible recentering, respecting reduced motion and hidden viewer alignment', () => {
  const { viewport, controller, lock } = setup()
  viewport.deferSmooth = true
  controller.goTo(1)
  controller.refresh()
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 286,
    behavior: 'smooth',
  })
  lock()
  controller.refresh()
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 286,
    behavior: 'instant',
  })
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  controller.goTo(2)
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 522,
    behavior: 'instant',
  })
  controller.destroy()
})

it('normalizes vertical wheels while preserving horizontal scroll and pinch zoom', async () => {
  const { viewport, controller } = setup()
  const wheel = event('wheel', {
    deltaX: 0,
    deltaY: 18,
    deltaMode: 1,
    ctrlKey: false,
  })
  viewport.dispatchEvent(wheel)
  expect(wheel.defaultPrevented).toBe(true)
  expect(viewport.scrollLeft).toBe(288)
  await vi.advanceTimersByTimeAsync(140)
  expect(viewport.scrollTo).toHaveBeenLastCalledWith({
    left: 286,
    behavior: 'smooth',
  })
  const horizontal = event('wheel', {
    deltaX: 30,
    deltaY: 0,
    deltaMode: 0,
    ctrlKey: false,
  })
  viewport.dispatchEvent(horizontal)
  expect(horizontal.defaultPrevented).toBe(false)
  const zoom = event('wheel', {
    deltaX: 0,
    deltaY: 30,
    deltaMode: 0,
    ctrlKey: true,
  })
  viewport.dispatchEvent(zoom)
  expect(zoom.defaultPrevented).toBe(false)
  controller.destroy()
})

it('cleans pending scroll frames, wheel timers, capture, and listeners on unmount', async () => {
  const { viewport, controller, onChange } = setup()
  viewport.dispatchEvent(
    event('wheel', { deltaX: 0, deltaY: 100, deltaMode: 0 }),
  )
  viewport.dispatchEvent(new Event('scroll'))
  expect(vi.getTimerCount()).toBe(2)
  controller.destroy()
  expect(vi.getTimerCount()).toBe(0)
  expect(disconnect).toHaveBeenCalled()
  onChange.mockClear()
  viewport.dispatchEvent(
    event('wheel', { deltaX: 0, deltaY: 100, deltaMode: 0 }),
  )
  viewport.dispatchEvent(new Event('scroll'))
  await vi.runAllTimersAsync()
  expect(onChange).not.toHaveBeenCalled()
})

it('cancels captures on pointer cancellation and blocks input during the viewer handoff', () => {
  const { viewport, controller, lock } = setup()
  viewport.dispatchEvent(
    event('pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      clientX: 300,
    }),
  )
  window.dispatchEvent(event('pointermove', { pointerId: 1, clientX: 90 }))
  window.dispatchEvent(event('pointercancel', { pointerId: 1 }))
  expect(viewport.captures.size).toBe(0)
  expect(viewport.dataset.dragging).toBeUndefined()
  lock()
  const click = event('click', { detail: 0 })
  viewport.dispatchEvent(click)
  expect(click.defaultPrevented).toBe(true)
  const left = viewport.scrollLeft
  viewport.dispatchEvent(
    event('wheel', { deltaX: 0, deltaY: 50, deltaMode: 0 }),
  )
  expect(viewport.scrollLeft).toBe(left)
  controller.destroy()
})
