import { afterEach, expect, it, vi } from 'vitest'
import { gsap } from 'gsap'
import { headerEntranceTiming, heroTextFadeTiming, observeStickyIdentity } from '@/components/one-pager/stickyIdentity'

const driver = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: driver }))
vi.mock('@/components/mosaic/motion', async () => {
  const { gsap } = await import('gsap')
  return { gsap: {
    ...gsap,
    registerPlugin: vi.fn(),
    matchMedia: () => {
      const context = gsap.context(() => {})
      return {
        add(query: string, setup: () => () => void) {
          if (window.matchMedia(query).matches) context.add(setup)
        },
        revert: () => context.revert(),
      }
    },
  } }
})

afterEach(() => {
  gsap.globalTimeline.clear()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

// GSAP drives real values here. The fixture supplies scroll distances and layout.
function header(scrollY = 0, reduced = false) {
  let travel = 200
  let cross: (() => void) | undefined
  vi.stubGlobal('window', {
    get scrollY() { return scrollY },
    matchMedia: (query: string) => ({ matches: query.includes('no-preference') ? !reduced : reduced }),
  })
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: () => void) { cross = callback }
    observe = vi.fn()
    disconnect = vi.fn()
  })
  type Resize = (entries: { target: object; borderBoxSize: { blockSize: number }[] }[]) => void
  const observers = new Map<object, Resize>()
  const disconnect = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: Resize) {}
    observe(target: object) { observers.set(target, this.callback) }
    disconnect = disconnect
  })
  const attributes = new Set<string>()
  const properties = new Map<string, string>()
  const pageProperties = new Map<string, string>()
  const main = {
    getAttribute: () => null,
    style: {
      setProperty: (key: string, value: string) => pageProperties.set(key, value),
      removeProperty: (key: string) => pageProperties.delete(key),
    },
  }
  const parts = Array.from({ length: 3 }, () => ({ '--identity-drop': 0 }))
  const bar = { '--header-exit': 0, firstElementChild: { children: parts }, getBoundingClientRect: () => ({ height: 59 }) }
  const heading = { inert: false, style: { setProperty: vi.fn(), removeProperty: vi.fn() } }
  const hero = {
    '--identity-opacity': 1,
    closest: () => main,
    getBoundingClientRect: () => ({ left: 32, height: 400 }),
    querySelector: (selector: string) => selector === '[data-one-pager-compact-bar]' ? bar : heading,
    hasAttribute: (key: string) => attributes.has(key),
    toggleAttribute: (key: string, value: boolean) => value ? attributes.add(key) : attributes.delete(key),
    removeAttribute: (key: string) => attributes.delete(key),
    style: {
      getPropertyValue: (key: string) => properties.get(key) ?? '',
      setProperty: (key: string, value: string) => properties.set(key, value),
      removeProperty: (key: string) => properties.delete(key),
    },
  }
  const anchor = { closest: () => hero, getBoundingClientRect: () => ({ left: 110, bottom: travel - scrollY, height: travel }) }
  const trigger = {
    animation: undefined as gsap.core.Tween | undefined,
    get progress() { return Math.max(0, Math.min(1, scrollY / 400)) },
    update: vi.fn(),
    getTween: () => undefined,
    refresh: () => {
      config.onRefreshInit()
      trigger.animation!.invalidate()
      config.onRefresh(trigger)
    },
  }
  type Config = {
    animation: gsap.core.Tween
    onRefreshInit: () => void
    onRefresh: (self: typeof trigger) => void
  }
  let config: Config
  driver.create.mockImplementation((options: Config) => {
    config = options
    trigger.animation = options.animation
    trigger.refresh()
    return trigger
  })
  const cleanup = observeStickyIdentity(anchor as unknown as HTMLElement)
  return {
    hero, heading, attributes, properties, pageProperties, disconnect, cleanup,
    opacity: () => Number(hero['--identity-opacity']),
    drops: () => parts.map(part => Number(part['--identity-drop'])),
    exitProgress: () => Number(bar['--header-exit']),
    advance(seconds: number) { gsap.globalTimeline.time(gsap.globalTimeline.time() + seconds, false) },
    scroll(y: number) { scrollY = y; cross?.() },
    settle() { trigger.animation!.progress(trigger.progress) },
    elapsed(seconds: number) {
      const entrance = gsap.getTweensOf(parts)[0]
      // Advance the GSAP clock independently of the paused ScrollTrigger animation.
      gsap.globalTimeline.time(entrance.startTime() + seconds, false)
    },
    setTravel(value: number) { travel = value; observers.get(anchor)!([{ target: anchor, borderBoxSize: [{ blockSize: value }] }]) },
    resizeBar(height: number) { observers.get(bar)!([{ target: bar, borderBoxSize: [{ blockSize: height }] }]) },
  }
}

it('starts both animations at the shrink threshold and finishes the fade on elapsed time', () => {
  const h = header()
  expect(driver.create).toHaveBeenCalledWith(expect.objectContaining({ trigger: h.hero, start: 'top top', end: 'bottom top', scrub: 0.1 }))
  for (const scroll of [100, 200, 201]) {
    h.scroll(scroll)
    h.settle()
    expect(h.properties.get('--hero-visible-height')).toBe(`${Math.max(200, 400 - scroll)}px`)
    expect(h.opacity()).toBe(1)
    expect(h.heading.inert).toBe(scroll > 200)
    expect(h.attributes.has('data-header-entering')).toBe(scroll > 200)
  }
  expect(h.attributes.has('data-stuck')).toBe(true)
  expect(h.attributes.has('data-header-entering')).toBe(true)
  expect(h.drops()).toEqual([1, 1, 1])
  h.elapsed(0.2)
  const first = h.drops()
  expect(first[0]).toBeLessThan(1)
  expect(first.slice(1)).toEqual([1, 1])
  expect(h.opacity()).toBeCloseTo(0.5)
  h.scroll(225)
  h.settle()
  expect(h.opacity()).toBeCloseTo(0.5)
  expect(h.drops()).toEqual(first)
  h.scroll(800)
  h.settle()
  expect(h.opacity()).toBeCloseTo(0.5)
  h.setTravel(200)
  expect(h.opacity()).toBeCloseTo(0.5)
  expect(h.drops()).toEqual(first)
  h.elapsed(0.6)
  expect(h.opacity()).toBe(0)
  expect(h.drops()[1]).toBeLessThan(1)
  expect(h.drops()[2]).toBe(1)
  h.elapsed(1.9)
  expect(h.drops().slice(0, 2)).toEqual([0, 0])
  expect(h.drops()[2]).toBeGreaterThan(0)
  h.elapsed(2)
  expect(h.drops()).toEqual([0, 0, 0])
  expect(h.attributes.has('data-header-entering')).toBe(false)
  expect(h.pageProperties.get('--one-pager-bar-height')).toBe('59px')
  h.resizeBar(67)
  expect(h.pageProperties.get('--one-pager-bar-height')).toBe('67px')
  h.cleanup()
  expect(h.attributes.size).toBe(0)
  expect(h.properties.size).toBe(0)
  expect(h.pageProperties.size).toBe(0)
  expect(h.disconnect).toHaveBeenCalledTimes(1)
  expect(h.heading.inert).toBe(false)
})

it('uses the tuned total time, cancels on return to the hero, and reads the setting again on re-entry', () => {
  const h = header()
  h.properties.set(headerEntranceTiming.property, '0.5s')
  h.properties.set(heroTextFadeTiming.property, '0.9s')
  h.scroll(300)
  h.settle()
  h.elapsed(0.45)
  expect(h.drops().slice(0, 2)).toEqual([0, 0])
  expect(h.drops()[2]).toBeGreaterThan(0)
  h.scroll(225)
  h.settle()
  expect(h.attributes.has('data-header-entering')).toBe(true)
  expect(h.opacity()).toBeCloseTo(0.5)
  h.scroll(200)
  h.settle()
  expect(h.attributes.has('data-stuck')).toBe(true)
  h.advance(0.3)
  expect(h.attributes.has('data-header-entering')).toBe(false)
  expect(h.attributes.has('data-stuck')).toBe(false)
  expect(h.opacity()).toBeCloseTo(5 / 6)
  h.advance(0.15)
  expect(h.opacity()).toBe(1)
  h.scroll(250)
  h.settle()
  expect(h.drops()).toEqual([1, 1, 1])
  h.elapsed(0.5)
  expect(h.drops()).toEqual([0, 0, 0])
  expect(h.attributes.has('data-header-entering')).toBe(false)
  h.scroll(0)
  h.settle()
  h.properties.set(headerEntranceTiming.property, '0s')
  h.properties.set(heroTextFadeTiming.property, '0s')
  h.scroll(300)
  h.settle()
  expect(h.attributes.has('data-stuck')).toBe(true)
  expect(h.attributes.has('data-header-entering')).toBe(false)
  expect(h.drops()).toEqual([0, 0, 0])
  expect(h.opacity()).toBe(0)
  h.scroll(0)
  h.settle()
  expect(h.opacity()).toBe(1)
  h.cleanup()
})

it('keeps the bar fixed through the fade and slide, and reverses a partial exit in place', () => {
  const h = header()
  h.scroll(280)
  h.settle()
  h.elapsed(0.6)
  const partsAtExit = h.drops()
  h.scroll(0)
  h.settle()
  expect(h.opacity()).toBe(0)
  h.advance(0.15)
  expect(h.opacity()).toBeCloseTo(0.375)
  expect(h.attributes.has('data-stuck')).toBe(true)
  expect(h.exitProgress()).toBeCloseTo(0.5)
  expect(h.drops()).toEqual(partsAtExit)

  h.scroll(280)
  h.settle()
  expect(h.opacity()).toBeCloseTo(0.375)
  expect(h.exitProgress()).toBeCloseTo(0.5)
  expect(h.drops()).toEqual(partsAtExit)
  h.advance(0.16)
  expect(h.opacity()).toBe(0)
  expect(h.exitProgress()).toBe(0)
  expect(h.drops()[0]).toBeLessThan(partsAtExit[0])
  h.advance(2)
  expect(h.drops()).toEqual([0, 0, 0])
  h.scroll(0)
  h.settle()
  h.advance(0.29)
  expect(h.exitProgress()).toBeLessThan(1)
  expect(h.attributes.has('data-stuck')).toBe(true)
  h.advance(0.02)
  expect(h.exitProgress()).toBe(1)
  expect(h.attributes.has('data-stuck')).toBe(false)
  expect(h.attributes.has('data-header-entering')).toBe(false)
  h.cleanup()
})

it('restores a deep scroll immediately and syncs visibility when the threshold is edited', () => {
  const h = header(800)
  expect(h.opacity()).toBe(0)
  expect(h.attributes.has('data-stuck')).toBe(true)
  expect(h.attributes.has('data-header-entering')).toBe(false)
  expect(h.drops()).toEqual([0, 0, 0])
  h.scroll(300)
  h.settle()
  expect(h.attributes.has('data-header-entering')).toBe(false)
  h.setTravel(280)
  expect(h.attributes.has('data-stuck')).toBe(true)
  expect(h.opacity()).toBe(0)
  expect(h.properties.get('--hero-visible-height')).toBe('120px')
  h.setTravel(350)
  expect(h.opacity()).toBe(1)
  h.cleanup()
})

it('switches directly at the minimum with reduced motion', () => {
  const h = header(900, true)
  expect(h.attributes.has('data-stuck')).toBe(true)
  h.scroll(200)
  expect(h.attributes.has('data-stuck')).toBe(false)
  h.scroll(201)
  expect(h.attributes.has('data-stuck')).toBe(true)
  expect(h.attributes.has('data-header-entering')).toBe(false)
  expect(driver.create).not.toHaveBeenCalled()
  h.cleanup()
})
