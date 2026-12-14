import { motionMs } from '@/lib/portfolioTokens'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { gsap } from '../mosaic/motion'

export const headerEntranceTiming = { property: '--header-entrance-duration', seconds: 2 } as const
export const heroTextFadeTiming = { property: '--hero-text-fade-duration', seconds: 0.4 } as const

/** Crossing the hero's shrink distance starts the text fade and compact header entrance. */
export function observeStickyIdentity(anchor: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger)
  const hero = anchor.closest<HTMLElement>('[data-one-pager-hero]')!
  const main = hero.closest('main')
  const heightOwner = main ?? hero
  const heading = hero.querySelector<HTMLElement>('[data-one-pager-hero-stack]')!
  const bar = hero.querySelector<HTMLElement>('[data-one-pager-compact-bar]')!
  const parts = Array.from(bar.firstElementChild!.children)
  let syncRange: (() => void) | undefined

  function duration(timing: { property: string; seconds: number }) {
    const override = parseFloat(hero.style.getPropertyValue(timing.property))
    return Number.isFinite(override) ? override : timing.seconds
  }

  function setStuck(stuck: boolean) {
    if (hero.hasAttribute('data-stuck') === stuck) return false
    hero.toggleAttribute('data-stuck', stuck)
    heading.inert = stuck
    // A wrapped bar can be taller than its CSS minimum. Start every piece
    // above the viewport even on the first frame of a restored scroll position.
    if (stuck) setBarHeight(bar.getBoundingClientRect().height)
    return true
  }
  function setBarHeight(height: number) {
    heightOwner.style.setProperty('--one-pager-bar-height', `${height}px`)
  }

  const media = gsap.matchMedia()
  media.add('(prefers-reduced-motion: no-preference)', () => {
    let wantsHeader = hero.hasAttribute('data-stuck')
    const fade = gsap.fromTo(hero, { '--identity-opacity': 1 }, {
      '--identity-opacity': 0, duration: heroTextFadeTiming.seconds, ease: 'none', paused: true,
    }).progress(wantsHeader ? 1 : 0)
    const entrance = gsap.fromTo(parts, { '--identity-drop': 1 }, {
      '--identity-drop': 0, duration: motionMs('headerPart') / 1000, stagger: motionMs('headerStagger') / 1000, ease: 'power1.out', paused: true,
      onComplete: () => hero.removeAttribute('data-header-entering'),
    })
    const exit = gsap.fromTo(bar, { '--header-exit': 0 }, {
      '--header-exit': 1, duration: motionMs('headerExit') / 1000, ease: 'power1.inOut', paused: true,
      onComplete: () => {
        setStuck(false)
        hero.removeAttribute('data-header-entering')
        entrance.pause(0)
      },
    })

    let height = 0
    let shrinkDistance = 0
    let refreshing = true
    function measure() {
      refreshing = true
      height = hero.getBoundingClientRect().height
      shrinkDistance = anchor.getBoundingClientRect().height
    }
    const scroll = { distance: 0 }
    function render() {
      hero.style.setProperty('--hero-visible-height', `${height - Math.min(scroll.distance, shrinkDistance)}px`)
      const stuck = scroll.distance > shrinkDistance
      if (stuck === wantsHeader) return
      wantsHeader = stuck
      const immediate = refreshing || main?.getAttribute('aria-busy') === 'true'
      const fadeSeconds = duration(heroTextFadeTiming)
      if (immediate || fadeSeconds <= 0) {
        fade.pause().progress(stuck ? 1 : 0)
      } else {
        fade.duration(fadeSeconds)
        if (stuck) fade.play()
        else fade.reverse()
      }
      if (!stuck) {
        entrance.pause()
        const exitSeconds = motionMs('headerExit') / 1000
        if (immediate || !exitSeconds) exit.pause().progress(1)
        else exit.duration(exitSeconds).play()
        return
      }
      if (!setStuck(true)) {
        // A change of direction mid-exit returns from the current offset.
        exit.reverse()
        if (hero.hasAttribute('data-header-entering')) entrance.resume()
        return
      }
      exit.pause(0)
      const seconds = duration(headerEntranceTiming)
      if (immediate || seconds <= 0) {
        entrance.pause().progress(1)
        return
      }
      hero.toggleAttribute('data-header-entering', true)
      entrance.timeScale(entrance.duration() / seconds).restart()
    }
    measure()
    const travel = gsap.fromTo(scroll, { distance: 0 }, {
      distance: () => height, ease: 'none', paused: true,
      onUpdate: () => { if (!refreshing) render() },
    })
    const trigger = ScrollTrigger.create({
      trigger: hero,
      start: 'top top',
      end: 'bottom top',
      animation: travel,
      scrub: 0.1,
      invalidateOnRefresh: true,
      onRefreshInit: measure,
      onRefresh: self => {
        self.update()
        self.getTween()?.progress(1, true)
        travel.progress(self.progress, true)
        render()
        refreshing = false
      },
    })
    syncRange = () => trigger.refresh()
    return () => {
      syncRange = undefined
      hero.style.removeProperty('--hero-visible-height')
      hero.removeAttribute('data-header-entering')
    }
  })
  media.add('(prefers-reduced-motion: reduce)', () => {
    const sync = () => setStuck(anchor.getBoundingClientRect().bottom < 0)
    sync()
    const crossing = new IntersectionObserver(sync)
    crossing.observe(anchor)
    syncRange = sync
    return () => {
      syncRange = undefined
      crossing.disconnect()
    }
  })

  const size = new ResizeObserver(entries => {
    if (entries.some(entry => entry.target !== bar)) {
      const offset = hero.getBoundingClientRect().left - anchor.getBoundingClientRect().left
      heading.style.setProperty('--hero-left-offset', `${offset}px`)
      syncRange?.()
    }
    const barSize = entries.find(entry => entry.target === bar)?.borderBoxSize[0]
    if (barSize?.blockSize && hero.hasAttribute('data-stuck')) setBarHeight(barSize.blockSize)
  })
  size.observe(hero)
  size.observe(heading)
  size.observe(anchor)
  size.observe(bar, { box: 'border-box' })

  return () => {
    size.disconnect()
    media.revert()
    heading.inert = false
    heading.style.removeProperty('--hero-left-offset')
    hero.removeAttribute('data-stuck')
    heightOwner.style.removeProperty('--one-pager-bar-height')
  }
}
