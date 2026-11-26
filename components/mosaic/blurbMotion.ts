import { portfolioMotion } from '@/lib/portfolioTokens'
import { gsap, mosaicEase, seconds } from './motion'
import { createGalleryBlurbTimeline } from './galleryBlurbMotion'
import type { NotesPresentation } from './notesPresentation'
import {
  createRectangleTimeline,
  type RectangleInkElements,
  type RectangleGeometry,
} from './rectangleMotion'

type Rect = { left: number; top: number; width: number; height: number }

export function blurbMotionGeometry(panel: Rect, button: Rect, pixel: number) {
  // Travel as one stroke-sized square; unfold only after its bottom-left
  // vertex reaches the panel's bottom-left corner.
  const x = button.left - panel.left + (button.width - pixel) / 2,
    y = button.top - panel.top + (button.height - pixel) / 2
  const center = { x: pixel / 2, y: panel.height - pixel / 2 }
  return {
    width: panel.width,
    height: panel.height,
    pixel,
    center,
    buttonPaths: [
      `M ${x} ${y} L ${x + pixel} ${y} L ${x + pixel} ${y + pixel} L ${x} ${y + pixel} Z`,
      `M ${x} ${y} L ${x + pixel} ${y}`,
      `M ${x + pixel} ${y} L ${x + pixel} ${y + pixel}`,
      `M ${x + pixel} ${y + pixel} L ${x} ${y + pixel}`,
      `M ${x} ${y + pixel} L ${x} ${y}`,
    ],
  }
}

export type BlurbMotionElements = RectangleInkElements & {
  layer: HTMLDivElement
  panel: HTMLElement
  content?: HTMLElement
  toggle: HTMLButtonElement
  anchor: HTMLSpanElement
}

/** One reversible timeline: a travelling square, panel corners, then content. */
export function createBlurbTimeline(
  ink: RectangleInkElements,
  panel: HTMLElement,
  geometry: RectangleGeometry & { buttonPaths: string[] },
  controlFill: string,
) {
  const rectangle = createRectangleTimeline(ink, geometry)
  const timeline = gsap.timeline({ paused: true }).timeScale(0.5)
  // Content reveals above fully visible ink, keeping the border solid throughout.
  gsap.set(ink.svg, { attr: { opacity: 1 } })
  const seed = [ink.shape, ...ink.edges].map(target =>
    target.getAttribute('d')!,
  )
  const buttonDuration = seconds(portfolioMotion.state)
  timeline.addLabel('notes', 0)
  ;[ink.shape, ...ink.edges].forEach((target, index) => {
    timeline.fromTo(
      target,
      { attr: { d: geometry.buttonPaths[index] } },
      {
        attr: { d: seed[index] },
        duration: buttonDuration,
        ease: mosaicEase.travel,
        immediateRender: false,
      },
      0,
    )
  })
  gsap.set(ink.paint, { attr: { fill: controlFill } })
  timeline.fromTo(
    ink.stroke,
    { attr: { 'stroke-width': 0 } },
    {
      attr: { 'stroke-width': geometry.pixel * 2 },
      duration: buttonDuration,
      ease: mosaicEase.travel,
      immediateRender: false,
    },
    0,
  )
  timeline.fromTo(
    ink.paint,
    { attr: { 'fill-opacity': 1 } },
    {
      attr: { 'fill-opacity': 0 },
      duration: buttonDuration,
      ease: mosaicEase.travel,
      immediateRender: false,
    },
    0,
  )
  timeline.addLabel('pixel', buttonDuration)
  timeline.set(
    ink.paint,
    { attr: { fill: 'var(--portfolio-accent-decoration)' } },
    'pixel',
  )
  timeline.add(rectangle, 'pixel')
  rectangle.paused(false)
  timeline.addLabel('filled')
  timeline.fromTo(
    panel,
    { opacity: 0 },
    {
      opacity: 1,
      duration: seconds(portfolioMotion.viewerChrome),
      ease: mosaicEase.fade,
      immediateRender: false,
    },
    'filled',
  )
  timeline.addLabel('content')
  return timeline
}

/** Owns layout/lifecycle only. Direction changes preserve the timeline/playhead. */
export function createBlurbMotion(
  elements: BlurbMotionElements,
  options: {
    intro: boolean
    expanded: boolean
    presentation?: NotesPresentation
    onMoving: () => void
    onSettled: (expanded: boolean) => void
  },
) {
  const { layer, panel, anchor, toggle } = elements
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  let requested = options.expanded
  let disposed = false
  let context: gsap.Context | null = null
  let timeline!: gsap.core.Timeline
  let bounds: DOMRect
  let button: DOMRect
  let root: DOMRect
  let pixel: number
  let exitWaiter: { release: () => void } | undefined
  let sizing: gsap.core.Tween | null = null
  let fixedHeight = false
  let geometryDirty = false

  function releaseHeight() {
    sizing?.kill()
    sizing = null
    panel.style.removeProperty('height')
    fixedHeight = false
  }

  function resizePanel() {
    // Read only at retarget/finish boundaries. The live copy keeps its natural
    // height inside the existing scroll viewport, even while the panel resizes.
    const previous = fixedHeight ? panel.getBoundingClientRect() : bounds
    releaseHeight()
    const next = panel.getBoundingClientRect()
    geometryDirty = true
    bounds = next
    if (media.matches || next.width !== previous.width) {
      settle()
      return
    }
    if (next.height === previous.height) return
    fixedHeight = true
    sizing = gsap.fromTo(
      panel.style,
      { height: `${previous.height}px` },
      {
        height: `${next.height}px`,
        duration: seconds(portfolioMotion.galleryNotesReveal),
        ease: 'power2.in',
        onComplete: () => {
          sizing = null
          panel.style.removeProperty('height')
          fixedHeight = false
          bounds = panel.getBoundingClientRect()
        },
      },
    )
  }

  function finish(expanded: boolean) {
    if (disposed || expanded !== requested) return
    elements.svg.setAttribute('opacity', '0')
    layer.dataset.controlsReady = ''
    // React commits animating and collapsed together so the revealed panel
    // cannot briefly inherit the previous collapsed state's visibility.
    options.onSettled(expanded)
    if (!expanded) {
      if (fixedHeight) {
        releaseHeight()
        geometryDirty = true
      }
      exitWaiter?.release()
    } else if (fixedHeight && !sizing) resizePanel()
  }
  function build() {
    context?.revert()
    root = layer.getBoundingClientRect()
    bounds = panel.getBoundingClientRect()
    button = anchor.getBoundingClientRect()
    pixel = parseFloat(getComputedStyle(panel).borderTopWidth)
    const geometry = blurbMotionGeometry(bounds, button, pixel)
    context = gsap.context(() => {
      elements.svg.setAttribute('viewBox', `0 0 ${root.width} ${root.height}`)
      gsap.set(elements.origin, {
        attr: {
          transform: `translate(${bounds.left - root.left} ${bounds.top - root.top})`,
        },
      })
      gsap.set(elements.travel, { attr: { transform: 'translate(0 0)' } })
      gsap.set(panel, { opacity: 0 })
      timeline =
        options.presentation === 'gallery'
          ? createGalleryBlurbTimeline(
              elements,
              panel,
              geometry,
              layer.dataset.horizontal === 'right' ? 'right' : 'left',
            )
          : createBlurbTimeline(
              elements,
              panel,
              geometry,
              getComputedStyle(toggle).backgroundColor,
            )
      timeline.eventCallback('onComplete', () => finish(true))
      timeline.eventCallback('onReverseComplete', () => finish(false))
    }, layer)
    layer.dataset.controlsReady = ''
  }
  function settle() {
    if (disposed) return
    releaseHeight()
    geometryDirty = false
    build()
    timeline.progress(requested ? 1 : 0, true).pause()
    panel.style.opacity = requested ? '1' : '0'
    finish(requested)
  }
  build()
  const resize = new ResizeObserver(entries => {
    // Ignore our own animated panel heights; only new natural copy geometry
    // can retarget a running resize. Collapse freezes that height for the ink.
    if (
      fixedHeight &&
      !entries.some(entry => entry.target === elements.content)
    )
      return
    const next = panel.getBoundingClientRect()
    if (
      options.presentation === 'gallery' &&
      requested &&
      timeline.progress() === 1 &&
      !media.matches
    ) {
      if (next.width !== bounds.width) settle()
      else if (fixedHeight || next.height !== bounds.height) resizePanel()
      return
    }
    if (
      next.width !== bounds.width ||
      next.height !== bounds.height ||
      next.left !== bounds.left ||
      next.top !== bounds.top
    )
      settle()
  })
  resize.observe(panel)
  if (options.presentation === 'gallery' && elements.content)
    resize.observe(elements.content)
  const changed = () => {
    if (media.matches) settle()
  }
  window.addEventListener('resize', settle)
  media.addEventListener('change', changed)
  if (options.intro && requested && !media.matches) {
    options.onMoving()
    timeline.play(0)
  } else settle()

  function setExpanded(expanded: boolean) {
    if (disposed) return
    requested = expanded
    if (media.matches) {
      settle()
      return
    }
    if (sizing) {
      sizing.kill()
      sizing = null
    }
    if (geometryDirty) {
      const progress = timeline.progress()
      build()
      timeline.progress(progress, true).pause()
      geometryDirty = false
    }
    options.onMoving()
    elements.svg.setAttribute('opacity', '1')
    if (expanded) timeline.play()
    else timeline.reverse()
    // Repeated intent at an endpoint must not leave content inert.
    if (timeline.progress() === (expanded ? 1 : 0)) finish(expanded)
  }
  return {
    get timeline() {
      return timeline
    },
    setExpanded,
    prepareExit(signal: AbortSignal): Promise<void> {
      if (disposed || signal.aborted) return Promise.resolve()
      return new Promise(resolve => {
        exitWaiter?.release()
        const release = () => {
          signal.removeEventListener('abort', abort)
          if (exitWaiter?.release === release) exitWaiter = undefined
          resolve()
        }
        const abort = () => {
          // A history reversal may already have resumed Notes in a layout
          // effect before the viewer cancels its passive preparation effect.
          if (!requested) timeline.pause()
          release()
        }
        exitWaiter = { release }
        signal.addEventListener('abort', abort, { once: true })
        setExpanded(false)
      })
    },
    settle,
    dispose() {
      disposed = true
      exitWaiter?.release()
      resize.disconnect()
      releaseHeight()
      window.removeEventListener('resize', settle)
      media.removeEventListener('change', changed)
      context?.revert()
      delete layer.dataset.controlsReady
    },
  }
}
