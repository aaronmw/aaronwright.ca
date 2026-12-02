import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { gsap } from '../mosaic/motion'
import { onePagerIntroTheme, onePagerTheme, surfaceColors } from './themes'

function pinHero(hero: HTMLElement, identity: HTMLElement) {
  const motion = gsap.fromTo(
    identity,
    { y: 0 },
    { y: 0, ease: 'none', paused: true, immediateRender: false },
  )
  return ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: () => {
      const height = hero.getBoundingClientRect().height
      const content = identity.getBoundingClientRect().height
      const distance = Math.max(0, Math.min(height / 2, height - content))
      // ScrollTrigger measures the natural hero here with the pin reverted.
      motion.vars.y = -distance / 2
      motion.invalidate()
      return `+=${distance}`
    },
    pin: true,
    // Keep the full-height spacer, without adding the pin duration below it.
    pinSpacing: false,
    animation: motion,
    scrub: 0.1,
    onRefresh: self => {
      self.update()
      self.getTween()?.progress(1)
      motion.progress(self.progress, true)
    },
  })
}

export function observeOnePagerTheme(surface: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger)
  const rows = Array.from(
    surface.querySelectorAll<HTMLElement>('[data-one-pager-project]'),
  )
  const glow = surface.querySelector<HTMLElement>('[data-one-pager-glow]')
  const cards = rows.map(
    row => row.querySelector<HTMLElement>('[data-gallery-slot]') ?? row,
  )
  const hero = surface.querySelector<HTMLElement>('[data-one-pager-hero]')
  const identity = hero?.querySelector<HTMLElement>(
    '[data-one-pager-hero-content]',
  )
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let refreshFrame = 0
  let disposed = false
  let trigger: ScrollTrigger
  let timeline: gsap.core.Timeline
  const createHeroPin = () =>
    hero && identity && !reduced.matches ? pinHero(hero, identity) : undefined
  let heroPin = createHeroPin()

  function rebuild() {
    if (disposed) return
    timeline.pause(0).clear()
    const scroll = window.scrollY
    const height = window.innerHeight
    const viewportOffset = scroll - height / 2
    const bounds = rows.map(row => row.getBoundingClientRect())
    const starts = bounds.map(rect => rect.top + viewportOffset)
    if (glow && !reduced.matches) {
      const centres = cards.map(card => {
        const rect = card.getBoundingClientRect()
        return rect.top + rect.height / 2 + viewportOffset
      })
      centres.forEach((centre, index) => {
        const start = index === 0
          ? starts[index]
          : (centres[index - 1] + centre) / 2
        const end = index === centres.length - 1
          ? starts[index] + bounds[index].height
          : (centre + centres[index + 1]) / 2
        timeline.to(glow, { opacity: 1, duration: centre - start, ease: 'none' }, start)
        timeline.to(glow, { opacity: 0, duration: end - centre, ease: 'none' }, centre)
      })
    }
    timeline.set(surface, surfaceColors(onePagerIntroTheme), 0)
    timeline.set(rows, { '--one-pager-spotlight': 0.7 }, 0)

    rows.forEach((row, index) => {
      const theme = onePagerTheme(
        row.dataset.onePagerProject ?? '',
      )
      if (reduced.matches) {
        const at = Math.max(0, starts[index])
        timeline.set(surface, surfaceColors(theme), at)
        timeline.set(row, { '--one-pager-spotlight': 1 }, at)
        if (index > 0)
          timeline.set(rows[index - 1], { '--one-pager-spotlight': 0.7 }, at)
        return
      }

      // Timeline units are scroll pixels. Each handoff spans the row's top
      // travelling from 60% to 40% of the viewport, around its existing midpoint.
      const at = Math.max(0, starts[index] - height * 0.1)
      const end = Math.max(at + 1, starts[index] + height * 0.1)
      const motion = {
        duration: end - at,
        ease: 'none',
        immediateRender: false,
      }
      const previous =
        index > 0
          ? onePagerTheme(rows[index - 1].dataset.onePagerProject ?? '')
          : onePagerIntroTheme
      timeline.fromTo(
        surface,
        surfaceColors(previous),
        { ...surfaceColors(theme), ...motion },
        at,
      )
      timeline.fromTo(
        row,
        { '--one-pager-spotlight': 0.7 },
        { '--one-pager-spotlight': 1, ...motion },
        at,
      )
      if (index > 0) {
        timeline.fromTo(
          rows[index - 1],
          { '--one-pager-spotlight': 1 },
          { '--one-pager-spotlight': 0.7, ...motion },
          at,
        )
      }
    })
  }

  const context = gsap.context(() => {
    // Capture original inline values even when refresh replaces timeline children.
    gsap.set(surface, surfaceColors(onePagerIntroTheme))
    gsap.set(rows, { '--one-pager-spotlight': 0.7 })
    if (glow) gsap.set(glow, { opacity: 0 })
    timeline = gsap.timeline({ paused: true })
    rebuild()
    trigger = ScrollTrigger.create({
      trigger: surface,
      start: 0,
      end: () => Math.max(1, timeline.duration()),
      animation: timeline,
      scrub: true,
      onRefreshInit: rebuild,
      onRefresh: self => {
        // Seek the same playhead after restored scroll, deep links or new geometry.
        self.update()
        timeline.time(Math.max(0, self.scroll()), true)
      },
    })
  }, surface)

  function scheduleRefresh() {
    if (disposed || refreshFrame) return
    refreshFrame = requestAnimationFrame(() => {
      refreshFrame = 0
      heroPin?.refresh()
      trigger.refresh()
    })
  }
  function motionChanged() {
    heroPin?.kill(true)
    heroPin = createHeroPin()
    trigger.refresh()
  }
  const resize = new ResizeObserver(scheduleRefresh)
  resize.observe(surface)
  // Natural text height can change after font loading without changing the
  // outer wrapper. Never observe the animated surface's changing height.
  if (identity) resize.observe(identity)
  document.fonts?.ready.then(scheduleRefresh)
  reduced.addEventListener('change', motionChanged)

  return () => {
    disposed = true
    cancelAnimationFrame(refreshFrame)
    resize.disconnect()
    reduced.removeEventListener('change', motionChanged)
    heroPin?.kill(true)
    trigger.kill()
    context.revert()
  }
}
