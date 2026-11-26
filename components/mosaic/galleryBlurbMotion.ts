import { portfolioMotion } from '@/lib/portfolioTokens'
import { gsap, mosaicEase, seconds } from './motion'
import type { RectangleGeometry, RectangleInkElements } from './rectangleMotion'

export function galleryBlurbPaths(
  width: number,
  height: number,
  edge: 'left' | 'right',
) {
  const rectangle = (left: number, right: number) => [
    `M ${left} 0 L ${right} 0 L ${right} ${height} L ${left} ${height} Z`,
    `M ${left} 0 L ${right} 0`,
    `M ${right} 0 L ${right} ${height}`,
    `M ${right} ${height} L ${left} ${height}`,
    `M ${left} ${height} L ${left} 0`,
  ]
  const origin = edge === 'right' ? width : 0
  return { closed: rectangle(origin, origin), open: rectangle(0, width) }
}

/** Fixed-height ink expands first; the black panel/text then fade over red ink. */
export function createGalleryBlurbTimeline(
  ink: RectangleInkElements,
  panel: HTMLElement,
  geometry: RectangleGeometry,
  edge: 'left' | 'right',
) {
  const paths = galleryBlurbPaths(geometry.width, geometry.height, edge)
  const timeline = gsap.timeline({ paused: true })
  gsap.set(ink.svg, { attr: { opacity: 1 } })
  gsap.set(ink.paint, {
    attr: { 'fill': 'var(--portfolio-accent-decoration)', 'fill-opacity': 1 },
  })
  gsap.set(ink.stroke, { attr: { 'stroke-width': 0 } })
  timeline.addLabel('closed', 0)
  ;[ink.shape, ...ink.edges].forEach((target, index) => {
    gsap.set(target, { attr: { d: paths.closed[index] } })
    timeline.fromTo(
      target,
      { attr: { d: paths.closed[index] } },
      {
        attr: { d: paths.open[index] },
        duration: seconds(portfolioMotion.galleryNotesExpand),
        ease: mosaicEase.viewer,
        immediateRender: false,
      },
      0,
    )
  })
  timeline.addLabel('filled')
  // Compositing the opaque black panel over red produces the fill colour fade
  // on the same clock as all white content, without changing its layout.
  timeline.fromTo(
    panel,
    { opacity: 0 },
    {
      opacity: 1,
      duration: seconds(portfolioMotion.galleryNotesReveal),
      ease: mosaicEase.fade,
      immediateRender: false,
    },
    'filled',
  )
  timeline.addLabel('content')
  return timeline
}
