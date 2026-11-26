import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { prepareGallerySurface } from '@/components/gallery/prepareSurface'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) =>
    setTimeout(callback, 16),
  )
  vi.stubGlobal('cancelAnimationFrame', clearTimeout)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('waits for the flattening animation before allowing the viewer snapshot', async () => {
  let complete!: () => void
  const finished = new Promise<void>(resolve => {
    complete = resolve
  })
  const surface = {
    getAnimations: () => [{ finished }],
  } as unknown as HTMLElement
  const result = prepareGallerySurface(surface, new AbortController().signal)
  const callback = vi.fn()
  result.then(callback)
  await vi.advanceTimersByTimeAsync(16)
  expect(callback).not.toHaveBeenCalled()
  complete()
  expect(await result).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})

it('cancels a pending open without leaving a timeout or frame behind', async () => {
  const surface = {
    getAnimations: () => [{ finished: new Promise(() => {}) }],
  } as unknown as HTMLElement
  const controller = new AbortController()
  const result = prepareGallerySurface(surface, controller.signal)
  await vi.advanceTimersByTimeAsync(16)
  controller.abort()
  expect(await result).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
})

it('allows reduced-motion surfaces without an animation and abandons stuck transitions', async () => {
  const still = { getAnimations: () => [] } as unknown as HTMLElement
  const result = prepareGallerySurface(still, new AbortController().signal)
  await vi.advanceTimersByTimeAsync(16)
  expect(await result).toBe(true)
  const stuck = {
    getAnimations: () => [{ finished: new Promise(() => {}) }],
  } as unknown as HTMLElement
  const pending = prepareGallerySurface(stuck, new AbortController().signal)
  await vi.advanceTimersByTimeAsync(716)
  expect(await pending).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
})
