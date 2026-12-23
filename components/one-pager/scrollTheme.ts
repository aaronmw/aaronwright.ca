import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { gsap } from '../mosaic/motion'
import { onePagerIntroTheme, onePagerTheme, surfaceColors, type OnePagerTheme } from './themes'

export function observeOnePagerTheme(surface: HTMLElement, overrides?: Record<string, OnePagerTheme>,
  background = onePagerIntroTheme.background, text = onePagerIntroTheme.text) {
  const intro = { ...onePagerIntroTheme, background, text }
  gsap.registerPlugin(ScrollTrigger)
  const rows = Array.from(
    surface.querySelectorAll<HTMLElement>('[data-one-pager-project]'),
  )
  const themes = rows.map(row => {
    const id = row.dataset.onePagerProject ?? ''
    return overrides?.[id] ?? onePagerTheme(id)
  })
  const glow = surface.querySelector<HTMLElement>('[data-one-pager-glow]')
  const cards = rows.map(
    row => row.querySelector<HTMLElement>('[data-gallery-slot]') ?? row,
  )
  const hero = surface.querySelector<HTMLElement>('[data-one-pager-hero]')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let refreshFrame = 0
  let disposed = false
  let trigger: ScrollTrigger
  let timeline: gsap.core.Timeline
  let layoutKey = ''
  // A deep link or a fast scroll can cross every handoff in one frame.
  // Interpolate in memory so GSAP never reads computed CSS between writes
  // to successive projects. Publish only the final values for this frame.
  const writers: (() => void)[] = []
  function track<T extends Record<string, string | number>>(element: HTMLElement, initial: T) {
    const state = { ...initial }
    for (const property of Object.keys(initial)) {
      const write = gsap.quickSetter(element, property)
      let last = initial[property]
      writers.push(() => {
        if (state[property] === last) return
        last = state[property]
        write(last)
      })
    }
    return state
  }
  const colors = track(surface, surfaceColors(intro))
  // Safari exposes the document behind its bottom toolbar at the end of the page.
  // Switch the canvas once, without animating inherited properties on every frame.
  const canvasDefault = { '--one-pager-canvas': 'var(--portfolio-surface)' }
  const canvas = track(document.documentElement, canvasDefault)
  const spotlights = rows.map(row => track(row, { '--one-pager-spotlight': 0.7 }))
  const light = glow && track(glow, { opacity: 0 })
  function paint() {
    for (const write of writers) write()
  }

  function rebuild() {
    if (disposed) return
    const scroll = window.scrollY
    const height = window.innerHeight
    const viewportOffset = scroll - height / 2
    const bounds = rows.map(row => row.getBoundingClientRect())
    const starts = bounds.map(rect => rect.top + viewportOffset)
    const centres = glow && !reduced.matches ? cards.map(card => {
      const rect = card.getBoundingClientRect()
      return rect.top + rect.height / 2 + viewportOffset
    }) : []
    // Fonts, resize and ScrollTrigger can report the same layout on startup.
    // Read before writing styles and retain the scrub timeline when it still fits.
    const key = [height, reduced.matches, ...starts, ...centres, bounds.at(-1)?.height].join('|')
    if (key === layoutKey) return
    layoutKey = key
    timeline.pause(0, true).clear()
    if (light && !reduced.matches) {
      centres.forEach((centre, index) => {
        const start = index === 0
          ? starts[index]
          : (centres[index - 1] + centre) / 2
        const end = index === centres.length - 1
          ? starts[index] + bounds[index].height
          : (centre + centres[index + 1]) / 2
        timeline.to(light, { opacity: 1, duration: centre - start, ease: 'none' }, start)
        timeline.to(light, { opacity: 0, duration: end - centre, ease: 'none' }, centre)
      })
    }
    timeline.set(colors, surfaceColors(intro), 0)
    timeline.set(canvas, canvasDefault, 0)
    const last = themes.at(-1)
    if (last) {
      timeline.set(canvas, {
        '--one-pager-canvas': `light-dark(${last.background}, ${last.text})`,
      }, Math.max(0, starts[starts.length - 1]))
    }
    timeline.set(spotlights, { '--one-pager-spotlight': 0.7 }, 0)

    spotlights.forEach((row, index) => {
      const theme = themes[index]
      if (reduced.matches) {
        const at = Math.max(0, starts[index])
        timeline.set(colors, surfaceColors(theme), at)
        timeline.set(row, { '--one-pager-spotlight': 1 }, at)
        if (index > 0)
          timeline.set(spotlights[index - 1], { '--one-pager-spotlight': 0.7 }, at)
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
          ? themes[index - 1]
          : intro
      timeline.fromTo(
        colors,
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
          spotlights[index - 1],
          { '--one-pager-spotlight': 1 },
          { '--one-pager-spotlight': 0.7, ...motion },
          at,
        )
      }
    })
  }

  const context = gsap.context(() => {
    // Capture original inline values even when refresh replaces timeline children.
    gsap.set(surface, surfaceColors(intro))
    gsap.set(document.documentElement, canvasDefault)
    gsap.set(rows, { '--one-pager-spotlight': 0.7 })
    if (glow) gsap.set(glow, { opacity: 0 })
    timeline = gsap.timeline({ paused: true, onUpdate: paint })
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
        paint()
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
  if (hero) resize.observe(hero)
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
