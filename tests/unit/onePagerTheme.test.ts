import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { gsap } from 'gsap'
import { observeOnePagerTheme } from '@/components/one-pager/scrollTheme'
import {
  onePagerIntroTheme,
  onePagerTheme,
  onePagerThemes,
} from '@/components/one-pager/themes'
import { onePagerGroups } from '@/components/one-pager/projects'

const animation = vi.hoisted(() => ({ create: vi.fn() }))
// Exercise real GSAP interpolation, seeking and cleanup; only the browser's
// scroll driver is replaced. Plain objects stand in for CSS animation targets.
vi.mock('@/components/mosaic/motion', async () => {
  const { gsap } = await import('gsap')
  return { gsap: { ...gsap, registerPlugin: vi.fn() } }
})
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: { create: animation.create },
}))

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.unstubAllGlobals())

function fixture(initialScroll = 0, reducedMotion = false) {
  let scroll = initialScroll
  const absoluteTops = [1000, 1600, 2200]
  const cardCentreOffsets = [300, 400, 300]
  const glow = { opacity: 0 }
  const heroDimensions = { height: 500, contentHeight: 180 }
  const identity = {
    y: 0,
    getBoundingClientRect: vi.fn(() => ({
      height: heroDimensions.contentHeight,
    })),
  }
  const hero = {
    getBoundingClientRect: vi.fn(() => ({ height: heroDimensions.height })),
    querySelector: () => identity,
  }
  const rows = ['loopio', 'freshbooks', 'cycles-dot-money'].map(
    (id, index) => ({
      'dataset': { onePagerProject: id },
      '--one-pager-spotlight': 0.7,
      'getBoundingClientRect': vi.fn(() => ({
        top: absoluteTops[index] - scroll,
        height: 600,
      })),
      'querySelector': () => ({
        getBoundingClientRect: () => ({
          top: absoluteTops[index] + cardCentreOffsets[index] - 100 - scroll,
          height: 200,
        }),
      }),
    }),
  )
  const surface = {
    '--one-pager-light-surface': '#ffffff',
    '--one-pager-dark-surface': '#0c0a09',
    querySelectorAll: () => rows,
    querySelector: (selector: string) =>
      selector === '[data-one-pager-glow]' ? glow : hero,
  }
  const reduced = Object.assign(new EventTarget(), { matches: reducedMotion })
  vi.stubGlobal('window', {
    innerHeight: 1000,
    get scrollY() {
      return scroll
    },
    matchMedia: () => reduced,
  })
  let fontsReady!: () => void
  vi.stubGlobal('document', {
    fonts: {
      ready: new Promise<void>(resolve => {
        fontsReady = resolve
      }),
    },
  })
  const frames = new Map<number, FrameRequestCallback>()
  let frameId = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback)
    return frameId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  let resize!: () => void
  const disconnect = vi.fn()
  const observe = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe = observe
      disconnect = disconnect
    },
  )
  type Config = {
    animation: gsap.core.Timeline
    start: number
    end: () => number
    scrub: boolean
    onRefreshInit: () => void
    onRefresh: (self: typeof trigger) => void
  }
  let config!: Config
  const trigger = {
    scroll: () => scroll,
    update: vi.fn(() =>
      config.animation.totalProgress(
        Math.max(0, Math.min(1, scroll / config.end())),
      ),
    ),
    refresh: vi.fn(() => {
      config.onRefreshInit()
      config.onRefresh(trigger)
    }),
    kill: vi.fn(),
  }
  type PinConfig = {
    pin: true
    pinSpacing: boolean
    trigger: typeof hero
    animation: gsap.core.Tween
    end: () => string
    scrub: number
    onRefresh: (self: typeof pin) => void
  }
  let pinConfig: PinConfig | undefined
  let pinDistance = 0
  const pin = {
    progress: 0,
    getTween: () => undefined,
    update: () => {
      pin.progress = Math.max(0, Math.min(1, scroll / (pinDistance || 1)))
      pinConfig?.animation.progress(pin.progress)
    },
    refresh: () => {
      if (!pinConfig) return
      pinDistance = Number(pinConfig.end().slice(2))
      pinConfig.onRefresh(pin)
    },
    kill: vi.fn(() => {
      pinConfig?.animation.revert()
      pinConfig = undefined
    }),
  }
  animation.create.mockImplementation((options: Config | PinConfig) => {
    if ('pin' in options) {
      pinConfig = options
      pin.refresh()
      return pin
    }
    config = options
    trigger.refresh()
    return trigger
  })
  const cleanup = observeOnePagerTheme(surface as unknown as HTMLElement)
  return {
    surface,
    glow,
    hero,
    identity,
    heroDimensions,
    pin,
    get pinConfig() {
      return pinConfig
    },
    observe,
    rows,
    absoluteTops,
    reduced,
    frames,
    trigger,
    disconnect,
    fontsReady,
    cleanup,
    timeline: config.animation,
    config,
    spotlight: () => rows.map(row => Number(row['--one-pager-spotlight'])),
    resize: () => resize(),
    scrollTo: (next: number) => {
      scroll = next
      if (pinConfig) pin.update()
      config.animation.totalProgress(
        Math.max(0, Math.min(1, scroll / config.end())),
      )
    },
    flush: () => {
      const pending = Array.from(frames.values())
      frames.clear()
      pending.forEach(callback => callback(0))
    },
  }
}

describe('One-pager scroll timeline', () => {
  it('peaks at card centres and fades out halfway between them in either scroll direction', () => {
    const page = fixture(800)
    expect(page.glow.opacity).toBe(1)
    for (const [scroll, opacity] of [
      [500, 0], [650, 0.5], [800, 1], [1150, 0], [1500, 1],
      [1750, 0], [2000, 1], [2300, 0], [975, 0.5],
    ]) {
      page.scrollTo(scroll)
      expect(page.glow.opacity).toBeCloseTo(opacity)
    }
    page.cleanup()
    expect(page.glow.opacity).toBe(0)
  })
  it('pins the hero with a smoothed content transform and preserves project boundaries', () => {
    const page = fixture()
    expect(page.pinConfig).toMatchObject({
      trigger: page.hero,
      pin: true,
      pinSpacing: false,
      scrub: 0.1,
    })
    expect(page.identity.y).toBe(0)
    const reads = page.hero.getBoundingClientRect.mock.calls.length
    page.scrollTo(125)
    expect(page.identity.y).toBe(-62.5)
    page.scrollTo(250)
    expect(page.identity.y).toBe(-125)
    page.scrollTo(1100)
    expect(page.identity.y).toBe(-125)
    expect(page.spotlight()).toEqual([0.85, 0.85, 0.7])
    page.scrollTo(125)
    expect(page.identity.y).toBe(-62.5)
    expect(page.hero.getBoundingClientRect).toHaveBeenCalledTimes(reads)
    expect(page.observe.mock.calls.map(([target]) => target)).toEqual([
      page.surface,
      page.identity,
    ])
    page.cleanup()
  })
  it('restores a partially collapsed hero and adapts to viewport and text height changes', async () => {
    const page = fixture(125)
    expect(page.identity.y).toBe(-62.5)
    page.heroDimensions.height = 600
    page.resize()
    page.flush()
    expect(page.identity.y).toBeCloseTo(-62.5)
    page.heroDimensions.contentHeight = 480
    page.fontsReady()
    await Promise.resolve()
    page.flush()
    expect(page.identity.y).toBe(-60)
    page.scrollTo(500)
    expect(page.identity.y).toBe(-60)
    page.cleanup()
  })
  it('covers every project and uses the sampled Toolbox lavender across its theme', () => {
    expect(Object.keys(onePagerThemes)).toEqual(
      onePagerGroups.flatMap(group => group.projects),
    )
    expect(onePagerTheme('aarons-toolbox')).toMatchObject({
      background: '#f6f0ff',
      text: '#191026',
      accentStyle: { '--portfolio-accent-decoration': '#a569ff' },
    })
    expect(onePagerTheme('unknown')).toBe(onePagerIntroTheme)
  })
  it.each([
    ...Object.entries(onePagerThemes),
    [
      'Loopio viewer',
      { accentStyle: onePagerThemes.loopio.viewerAccentStyle },
    ] as const,
  ])(
    'keeps %s accent labels readable at rest and on hover',
    (_id, { accentStyle }) => {
      function luminance(hex: string) {
        const channels = [1, 3, 5].map(start => {
          const value = parseInt(hex.slice(start, start + 2), 16) / 255
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4
        })
        return (
          channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
        )
      }
      for (const [fill, ink] of [
        [
          accentStyle['--portfolio-accent-decoration'],
          accentStyle['--portfolio-on-accent'],
        ],
        [
          accentStyle['--portfolio-accent-hover'],
          accentStyle['--portfolio-on-accent-hover'],
        ],
      ]) {
        const background = luminance(fill)
        const foreground = luminance(ink)
        const contrast =
          (Math.max(background, foreground) + 0.05) /
          (Math.min(background, foreground) + 0.05)
        expect(contrast).toBeGreaterThanOrEqual(4.5)
      }
    },
  )
  it('scrubs colour and the shared opacity/scale value through the same handoff', () => {
    const page = fixture()
    expect(page.config.scrub).toBe(true)
    expect(page.config.start).toBe(0)
    expect(page.spotlight()).toEqual([0.7, 0.7, 0.7])
    page.scrollTo(600)
    expect(page.spotlight()).toEqual([1, 0.7, 0.7])
    expect(page.surface['--one-pager-light-surface']).toBe('#e6f7f6')
    page.scrollTo(1050)
    expect(page.spotlight()).toEqual([0.925, 0.775, 0.7])
    expect(page.surface['--one-pager-light-surface']).toBe('rgba(230,246,248,1)')
    page.scrollTo(1100)
    expect(page.spotlight()).toEqual([0.85, 0.85, 0.7])
    expect(page.surface['--one-pager-light-surface']).toBe('rgba(231,244,249,1)')
    page.scrollTo(1200)
    expect(page.spotlight()).toEqual([0.7, 1, 0.7])
    expect(page.surface['--one-pager-light-surface']).toBe('#e7f1fc')
    page.cleanup()
  })
  it('seeks and reverses without creating new animations or measuring layout during scroll', () => {
    const page = fixture()
    const children = page.timeline.getChildren()
    const reads = page.rows.map(
      row => row.getBoundingClientRect.mock.calls.length,
    )
    page.scrollTo(1100)
    const halfway = {
      background: page.surface['--one-pager-light-surface'],
      spotlight: page.spotlight(),
    }
    page.scrollTo(10000)
    expect(page.spotlight()).toEqual([0.7, 0.7, 1])
    page.scrollTo(1100)
    expect({
      background: page.surface['--one-pager-light-surface'],
      spotlight: page.spotlight(),
    }).toEqual(halfway)
    page.scrollTo(100)
    expect(page.spotlight()).toEqual([0.7, 0.7, 0.7])
    expect(page.surface['--one-pager-light-surface']).toBe('#ffffff')
    expect(page.timeline.getChildren()).toEqual(children)
    expect(
      page.rows.map(row => row.getBoundingClientRect.mock.calls.length),
    ).toEqual(reads)
    expect(page.timeline.paused()).toBe(true)
    page.cleanup()
  })
  it('restores a mid-handoff scroll position and refreshes resized geometry at the same scroll', async () => {
    const page = fixture(1100)
    expect(page.spotlight()).toEqual([0.85, 0.85, 0.7])
    page.absoluteTops[1] = 1900
    page.absoluteTops[2] = 2500
    page.resize()
    page.resize()
    page.fontsReady()
    await Promise.resolve()
    expect(page.frames.size).toBe(1)
    page.flush()
    expect(page.spotlight()).toEqual([1, 0.7, 0.7])
    expect(page.surface['--one-pager-light-surface']).toBe('#e6f7f6')
    expect(page.trigger.refresh).toHaveBeenCalledTimes(2)
    page.cleanup()
  })
  it('uses discrete reduced-motion handoffs and rebuilds safely when the preference changes', () => {
    const page = fixture(1050, true)
    expect(page.pinConfig).toBeUndefined()
    expect(page.identity.y).toBe(0)
    expect(page.spotlight()).toEqual([1, 0.7, 0.7])
    expect(page.glow.opacity).toBe(0)
    page.scrollTo(1150)
    expect(page.spotlight()).toEqual([0.7, 1, 0.7])
    page.reduced.matches = false
    page.reduced.dispatchEvent(new Event('change'))
    expect(page.identity.y).toBe(-125)
    expect(page.spotlight()).toEqual([0.775, 0.925, 0.7])
    page.scrollTo(1500)
    expect(page.glow.opacity).toBe(1)
    page.reduced.matches = true
    page.reduced.dispatchEvent(new Event('change'))
    expect(page.pinConfig).toBeUndefined()
    expect(page.identity.y).toBe(0)
    expect(page.spotlight()).toEqual([0.7, 1, 0.7])
    expect(page.glow.opacity).toBe(0)
    page.cleanup()
  })
  it('releases the timeline, trigger, observers and delayed work and restores initial values', async () => {
    const page = fixture()
    page.scrollTo(1100)
    page.resize()
    page.cleanup()
    expect(page.spotlight()).toEqual([0.7, 0.7, 0.7])
    expect(page.pin.kill).toHaveBeenCalledWith(true)
    expect(page.identity.y).toBe(0)
    expect(page.surface['--one-pager-light-surface']).toBe('#ffffff')
    expect(page.trigger.kill).toHaveBeenCalledOnce()
    expect(page.timeline.parent).toBeNull()
    expect(page.disconnect).toHaveBeenCalledOnce()
    expect(page.frames.size).toBe(0)
    page.fontsReady()
    await Promise.resolve()
    page.reduced.dispatchEvent(new Event('change'))
    expect(page.trigger.refresh).toHaveBeenCalledTimes(1)
    expect(page.frames.size).toBe(0)
  })
})
