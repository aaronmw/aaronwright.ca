import { afterEach, expect, it, vi } from 'vitest'
import {
  activeOnePagerIndex,
  nearestViewportCard,
  observeOnePagerViewport,
} from '@/components/one-pager/viewport'
import { galleryMediaActive } from '@/components/gallery/settings'

afterEach(() => vi.unstubAllGlobals())
it('selects the nearest visible card, then gives focus priority over hover', () => {
  expect(
    nearestViewportCard(
      [
        { index: 0, top: -300, bottom: 100 },
        { index: 1, top: 300, bottom: 700 },
        { index: 2, top: 1001, bottom: 1400 },
      ],
      1000,
    ),
  ).toBe(1)
  expect(
    nearestViewportCard([{ index: 0, top: -400, bottom: 0 }], 1000),
  ).toBeNull()
  expect(activeOnePagerIndex(4, 3, 0)).toBe(0)
  expect(activeOnePagerIndex(4, 3, null)).toBe(3)
  expect(activeOnePagerIndex(4, null, null)).toBe(4)
  expect(activeOnePagerIndex(null, null, null)).toBeNull()
  expect(galleryMediaActive('stills', false, 0, 0)).toBe(false)
  expect(galleryMediaActive('stills', true, 1, 0)).toBe(false)
})

it('batches scroll reads, reports only changed selection/visibility, and releases observers and scheduled work', () => {
  const events = new EventTarget()
  vi.stubGlobal('window', events)
  vi.stubGlobal('innerHeight', 1000)
  let intersection!: IntersectionObserverCallback
  const disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        intersection = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const resizeDisconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect = resizeDisconnect
    },
  )
  let nextFrame = 0
  const frames = new Map<number, FrameRequestCallback>()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback)
    return nextFrame
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  function flush() {
    const pending = Array.from(frames.values())
    frames.clear()
    pending.forEach(callback => callback(0))
  }
  const rects = [
    { top: 100, bottom: 300 },
    { top: 600, bottom: 1000 },
  ]
  const cards = rects.map((_, index) => ({
    dataset: { gallerySlot: String(index) },
    getBoundingClientRect: vi.fn(() => rects[index]),
  }))
  const root = { querySelectorAll: () => cards } as unknown as HTMLElement
  const change = vi.fn()
  const cleanup = observeOnePagerViewport(root, change)
  intersection(
    cards.map(target => ({
      target,
      isIntersecting: true,
    })) as unknown as IntersectionObserverEntry[],
    {} as IntersectionObserver,
  )
  events.dispatchEvent(new Event('scroll'))
  events.dispatchEvent(new Event('scroll'))
  expect(frames.size).toBe(1)
  expect(cards[0].getBoundingClientRect).not.toHaveBeenCalled()
  flush()
  expect(change).toHaveBeenLastCalledWith({ center: 0, visible: [0, 1] })
  events.dispatchEvent(new Event('scroll'))
  flush()
  expect(change).toHaveBeenCalledTimes(1)
  rects[0] = { top: -200, bottom: 0 }
  rects[1] = { top: 300, bottom: 700 }
  events.dispatchEvent(new Event('scroll'))
  flush()
  expect(change).toHaveBeenLastCalledWith({ center: 1, visible: [1] })
  events.dispatchEvent(new Event('scroll'))
  cleanup()
  expect(frames.size).toBe(0)
  expect(disconnect).toHaveBeenCalledOnce()
  expect(resizeDisconnect).toHaveBeenCalledOnce()
  events.dispatchEvent(new Event('scroll'))
  expect(frames.size).toBe(0)
})
