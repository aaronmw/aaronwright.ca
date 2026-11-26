import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { gsap } from '../mosaic/motion'
import { onePagerIntroTheme, onePagerTheme } from './themes'

/** One owner for hero collapse, page colour and spotlight; layout is read only on refresh. */
export function observeOnePagerTheme(surface: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger)
  const rows = Array.from(
    surface.querySelectorAll<HTMLElement>('[data-one-pager-project]'),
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

  function rebuild() {
    if (disposed) return
    timeline.pause(0).clear()
    // Discard the previous viewport's pixel height before measuring the fixed
    // wrapper. A partially collapsed surface must not inflate its intrinsic size.
    if (hero) gsap.set(hero, { '--one-pager-hero-height': '50vh' })
    const scroll = window.scrollY
    const height = window.innerHeight
    const starts = rows.map(
      row => row.getBoundingClientRect().top + scroll - height / 2,
    )
    const heroHeight = hero?.getBoundingClientRect().height ?? 0
    const identityHeight = identity?.getBoundingClientRect().height ?? 0
    timeline.set(surface, { backgroundColor: onePagerIntroTheme.background }, 0)
    timeline.set(rows, { '--one-pager-spotlight': 0.7 }, 0)

    if (hero) {
      const collapsedHeight = Math.min(
        heroHeight,
        Math.max(heroHeight / 2, identityHeight),
      )
      const distance = heroHeight - collapsedHeight
      if (!reduced.matches && distance > 0) {
        // One pixel of height per pixel of scroll keeps the sticky hero's
        // bottom against its fixed wrapper until it reaches half height.
        timeline.fromTo(
          hero,
          { '--one-pager-hero-height': `${heroHeight}px` },
          {
            '--one-pager-hero-height': `${collapsedHeight}px`,
            'duration': distance,
            'ease': 'none',
            'immediateRender': false,
          },
          0,
        )
      } else {
        timeline.set(hero, { '--one-pager-hero-height': `${heroHeight}px` }, 0)
      }
    }

    rows.forEach((row, index) => {
      const backgroundColor = onePagerTheme(
        row.dataset.onePagerProject ?? '',
      ).background
      if (reduced.matches) {
        const at = Math.max(0, starts[index])
        timeline.set(surface, { backgroundColor }, at)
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
        { backgroundColor: previous.background },
        { backgroundColor, ...motion },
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
    gsap.set(surface, { backgroundColor: onePagerIntroTheme.background })
    gsap.set(rows, { '--one-pager-spotlight': 0.7 })
    if (hero) gsap.set(hero, { '--one-pager-hero-height': '50vh' })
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
      trigger.refresh()
    })
  }
  function motionChanged() {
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
    trigger.kill()
    context.revert()
  }
}
