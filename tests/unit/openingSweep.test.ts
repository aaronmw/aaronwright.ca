import { afterEach, expect, it, vi } from 'vitest'
import { startOpeningSweep } from '@/components/gallery/openingSweep'
import { gsap } from '@/components/mosaic/motion'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it.each([
  { state: 'idle', clocks: [] },
  { state: 'paused', clocks: [{ playState: 'paused', currentTime: 0 }] },
  { state: 'pending', clocks: [{ playState: 'running', currentTime: null }] },
])('opens a tilted card from its painted angle while the sweep is $state',
  ({ clocks }) => {
    const divider = {}
    const properties = new Map<string, string>()
    const card = {
      style: {
        setProperty: (key: string, value: string) => properties.set(key, value),
        removeProperty: (key: string) => properties.delete(key),
      },
      querySelector: () => divider,
      getAnimations: () => clocks,
    }
    const tile = { querySelector: () => card } as unknown as HTMLElement
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    vi.stubGlobal('getComputedStyle', (element: unknown) => element === divider
      ? { left: '400px', transform: 'matrix(1, 0, 0.25, 1, 0, 0)' }
      : { width: '800px' })
    vi.stubGlobal('DOMMatrixReadOnly', class { c = 0.25 })
    const sweep = startOpeningSweep(tile, 1)!
    try {
      const initial = parseFloat(properties.get('--comparison-skew')!)
      expect(initial).toBeCloseTo(Math.atan(0.25) * 180 / Math.PI)
      const render = vi.fn()
      const tween = sweep.handoff(render).pause()
      tween.progress(0.5)
      const { skew } = render.mock.lastCall![0]
      expect(skew).toBeGreaterThan(0)
      expect(skew).toBeLessThan(initial)
      tween.progress(1)
      expect(render).toHaveBeenLastCalledWith(expect.objectContaining({ value: 100, skew: 0, logoOffset: 1 }))
    } finally {
      sweep?.cancel()
    }
  },
)

it.each([-50, 50])('takes over a moving card at click time with velocity %i', velocity => {
  class Clock { currentTime = 1000; playState = 'running' }
  const clock = new Clock()
  vi.stubGlobal('CSSAnimation', Clock)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  function surfaceStyle() {
    const properties = new Map<string, string>()
    return {
      setProperty: (name: string, value: string) => properties.set(name, value),
      removeProperty: (name: string) => properties.delete(name),
      value: () => parseFloat(properties.get('--comparison-preview-before') ?? ''),
    }
  }
  const divider = {}
  const image = { style: surfaceStyle() }
  const card = {
    style: surfaceStyle(),
    querySelector: () => divider,
    getAnimations: () => [clock],
    cloneNode: () => image,
  }
  const tile = { matches: () => true, closest: () => ({}), querySelector: () => card } as unknown as HTMLElement
  vi.stubGlobal('getComputedStyle', (element: unknown) => element === card
    ? { width: '800px', getPropertyValue: () => '45px' }
    : { left: `${320 + velocity * 8 * (clock.currentTime - 1000) / 1000}px`, transform: 'none' })
  const animate = vi.spyOn(gsap, 'to')
  const sweep = startOpeningSweep(tile, 1)!
  try {
    const tween = animate.mock.results[0].value as gsap.core.Tween
    tween.pause()
    expect(clock.currentTime).toBe(1000)
    expect(card.style.value()).toBe(40)
    tween.progress(0.001)
    expect(Math.abs((card.style.value() - 40) / 0.001 - velocity)).toBeLessThan(10)
    const positions = Array.from({ length: 25 }, (_, i) => {
      tween.progress((i + 1) / 100)
      return card.style.value()
    })
    if (velocity < 0) {
      const minimum = positions.indexOf(Math.min(...positions))
      expect(minimum).toBeGreaterThan(0)
      expect(minimum).toBeLessThan(positions.length - 1)
      expect(positions[1] - positions[0]).toBeGreaterThan(positions[0] - 40)
      expect(positions.slice(minimum)).toEqual(positions.slice(minimum).sort((a, b) => a - b))
    } else {
      expect(positions).toEqual([...positions].sort((a, b) => a - b))
    }

    const atZoom = card.style.value()
    sweep.preview().start()
    expect(image.style.value()).toBe(atZoom)
    expect(card.style.value()).toBeNaN()
    tween.progress(0.6)
    const render = vi.fn()
    expect(sweep.handoff(render)).toBe(tween)
    expect(render).toHaveBeenLastCalledWith(expect.objectContaining({ value: image.style.value() }))
    tween.progress(1)
    expect(render).toHaveBeenLastCalledWith(expect.objectContaining({ value: 100, skew: 0, logoOffset: 1 }))
    expect(animate).toHaveBeenCalledTimes(1)
  } finally {
    sweep.cancel()
  }
})
