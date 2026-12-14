import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** WebKit can reset scroll on reload even with history.scrollRestoration set to auto. */
export function rememberHomepageScroll() {
  function save() {
    history.replaceState({ ...history.state, portfolioScrollY: scrollY }, '')
  }
  window.addEventListener('pagehide', save)
  return () => window.removeEventListener('pagehide', save)
}

// Observe only during startup. Re-evaluate the visible media after restored
// styles, fonts and scroll position have participated in layout.
export function observeInitialViewport(main: HTMLElement, homepage: boolean, ready: () => void) {
  const controller = new AbortController()
  const { signal } = controller
  const portrait = main.querySelector<HTMLImageElement>('[data-one-pager-hero] img')
  let decodingPortrait = false
  let portraitSettled = false
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const restoreScroll: unknown = homepage && navigation?.type === 'reload' ? history.state?.portfolioScrollY : undefined
  let needsLayout = homepage
  let frame = 0

  function intersects(element: HTMLElement) {
    const rect = element.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight &&
      rect.right > 0 && rect.left < innerWidth
  }
  function check() {
    frame = 0
    if (document.fonts.status === 'loading') {
      void document.fonts.ready.then(schedule)
      return
    }
    if (needsLayout) {
      needsLayout = false
      if (typeof restoreScroll === 'number' && Number.isFinite(restoreScroll) && scrollY !== restoreScroll)
        window.scrollTo({ top: restoreScroll, behavior: 'instant' })
      // Seek the compact identity and the project theme to the same restored layout.
      ScrollTrigger.refresh()
      schedule()
      return
    }
    if (homepage) {
      if (portrait && intersects(portrait) && !portraitSettled) {
        if (!decodingPortrait) {
          decodingPortrait = true
          const done = () => { portraitSettled = true; schedule() }
          void portrait.decode().then(done, done)
        }
        return
      }
      if (Array.from(main.querySelectorAll<HTMLElement>('[data-gallery-slot]:not([data-ready])')).some(intersects)) return
    }
    ready()
    stop()
  }
  function schedule() {
    if (!signal.aborted && !frame) frame = requestAnimationFrame(check)
  }
  const mutations = new MutationObserver(schedule)
  const resize = new ResizeObserver(schedule)
  function start() {
    if (signal.aborted) return
    // Run after the first post-commit layout and its viewport/resize observers.
    frame = requestAnimationFrame(() => {
      frame = 0
      mutations.observe(main, { subtree: true, attributes: true, attributeFilter: ['data-ready'] })
      resize.observe(main)
      window.addEventListener('scroll', schedule, { passive: true, signal })
      window.addEventListener('resize', schedule, { signal })
      schedule()
    })
  }
  function stop() {
    controller.abort()
    cancelAnimationFrame(frame)
    resize.disconnect()
    mutations.disconnect()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true, signal })
  else start()
  return stop
}
