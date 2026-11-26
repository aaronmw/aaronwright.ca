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
  const heroDimensions = { height: 500, contentHeight: 180 }
  const identity = {
    getBoundingClientRect: vi.fn(() => ({
      height: heroDimensions.contentHeight,
    })),
  }
  const hero = {
    '--one-pager-hero-height': '50vh',
    'getBoundingClientRect': vi.fn(() => ({ height: heroDimensions.height })),
    'querySelector': () => identity,
  }
  const rows = ['loopio', 'freshbooks', 'cycles-dot-money'].map(
    (id, index) => ({
      'dataset': { onePagerProject: id },
      '--one-pager-spotlight': 0.7,
      'getBoundingClientRect': vi.fn(() => ({
        top: absoluteTops[index] - scroll,
      })),
    }),
  )
  const surface = {
    backgroundColor: '#ffffff',
    querySelectorAll: () => rows,
    querySelector: () => hero,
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
  animation.create.mockImplementation((options: Config) => {
    config = options
    trigger.refresh()
    return trigger
  })
  const cleanup = observeOnePagerTheme(surface as unknown as HTMLElement)
  return {
    surface,
    hero,
    identity,
    heroDimensions,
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
  it('collapses the hero to half height on the same playhead and reverses without moving project boundaries', () => {
    const page = fixture()
    expect(page.hero['--one-pager-hero-height']).toBe('50vh')
    const reads = page.hero.getBoundingClientRect.mock.calls.length
    page.scrollTo(125)
    expect(page.hero['--one-pager-hero-height']).toBe('375px')
    page.scrollTo(250)
    expect(page.hero['--one-pager-hero-height']).toBe('250px')
    page.scrollTo(1100)
    expect(page.hero['--one-pager-hero-height']).toBe('250px')
    expect(page.spotlight()).toEqual([0.85, 0.85, 0.7])
    page.scrollTo(125)
    expect(page.hero['--one-pager-hero-height']).toBe('375px')
    expect(page.hero.getBoundingClientRect).toHaveBeenCalledTimes(reads)
    expect(page.observe.mock.calls.map(([target]) => target)).toEqual([
      page.surface,
      page.identity,
    ])
    page.cleanup()
  })
  it('restores a partially collapsed hero and adapts to viewport and text height changes', async () => {
    const page = fixture(125)
    expect(page.hero['--one-pager-hero-height']).toBe('375px')
    page.heroDimensions.height = 600
    page.resize()
    page.flush()
    expect(page.hero['--one-pager-hero-height']).toBe('475px')
    page.heroDimensions.contentHeight = 480
    page.fontsReady()
    await Promise.resolve()
    page.flush()
    expect(page.hero['--one-pager-hero-height']).toBe('480px')
    page.scrollTo(500)
    expect(page.hero['--one-pager-hero-height']).toBe('480px')
    page.cleanup()
  })
  it('covers every authored project and preserves the final near-black Figma copy', () => {
    expect(Object.keys(onePagerThemes)).toEqual(
      onePagerGroups.flatMap(group => group.projects),
    )
    expect(onePagerTheme('nextphrase-dot-app')).toEqual({
      background: '#fcecf2',
      text: 'rgb(38.5 1 12)',
      muted: '#a55371',
    })
    expect(onePagerTheme('unknown')).toBe(onePagerIntroTheme)
  })
  it('scrubs colour and the shared opacity/scale value through the same handoff', () => {
    const page = fixture()
    expect(page.config.scrub).toBe(true)
    expect(page.config.start).toBe(0)
    expect(page.spotlight()).toEqual([0.7, 0.7, 0.7])
    page.scrollTo(600)
    expect(page.spotlight()).toEqual([1, 0.7, 0.7])
    expect(page.surface.backgroundColor).toBe('#e7f4f1')
    page.scrollTo(1050)
    expect(page.spotlight()).toEqual([0.925, 0.775, 0.7])
    expect(page.surface.backgroundColor).toBe('rgba(232,244,244,1)')
    page.scrollTo(1100)
    expect(page.spotlight()).toEqual([0.85, 0.85, 0.7])
    expect(page.surface.backgroundColor).toBe('rgba(233,244,247,1)')
    page.scrollTo(1200)
    expect(page.spotlight()).toEqual([0.7, 1, 0.7])
    expect(page.surface.backgroundColor).toBe('#eaf3fd')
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
      background: page.surface.backgroundColor,
      spotlight: page.spotlight(),
    }
    page.scrollTo(10000)
    expect(page.spotlight()).toEqual([0.7, 0.7, 1])
    page.scrollTo(1100)
    expect({
      background: page.surface.backgroundColor,
      spotlight: page.spotlight(),
    }).toEqual(halfway)
    page.scrollTo(100)
    expect(page.spotlight()).toEqual([0.7, 0.7, 0.7])
    expect(page.surface.backgroundColor).toBe('#ffffff')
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
    expect(page.surface.backgroundColor).toBe('#e7f4f1')
    expect(page.trigger.refresh).toHaveBeenCalledTimes(2)
    page.cleanup()
  })
  it('uses discrete reduced-motion handoffs and rebuilds safely when the preference changes', () => {
    const page = fixture(1050, true)
    expect(page.hero['--one-pager-hero-height']).toBe('500px')
    expect(page.spotlight()).toEqual([1, 0.7, 0.7])
    page.scrollTo(1150)
    expect(page.spotlight()).toEqual([0.7, 1, 0.7])
    page.reduced.matches = false
    page.reduced.dispatchEvent(new Event('change'))
    expect(page.hero['--one-pager-hero-height']).toBe('250px')
    expect(page.spotlight()).toEqual([0.775, 0.925, 0.7])
    page.reduced.matches = true
    page.reduced.dispatchEvent(new Event('change'))
    expect(page.hero['--one-pager-hero-height']).toBe('500px')
    expect(page.spotlight()).toEqual([0.7, 1, 0.7])
    page.cleanup()
  })
  it('releases the timeline, trigger, observers and delayed work and restores initial values', async () => {
    const page = fixture()
    page.scrollTo(1100)
    page.resize()
    page.cleanup()
    expect(page.spotlight()).toEqual([0.7, 0.7, 0.7])
    expect(page.hero['--one-pager-hero-height']).toBe('50vh')
    expect(page.surface.backgroundColor).toBe('#ffffff')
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
