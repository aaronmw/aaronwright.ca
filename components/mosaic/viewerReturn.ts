import type { MosaicRect } from './types'
import type { gsap } from './motion'
import { cloneComparisonPreview } from '../comparison/snapshot'

/** Keep both screenshots and the divider together as the cover shrinks. */
export function comparisonReturnPreview(slide: HTMLElement, tile: HTMLElement) {
  const ready = '[data-image-comparison][data-comparison-state="ready"]'
  const viewer = slide.querySelector<HTMLElement>(ready)
  const card = tile.querySelector<HTMLElement>(ready)
  if (!viewer || !card) return

  const image = cloneComparisonPreview(card)
  image.style.setProperty('--comparison-preview-before', viewer.style.getPropertyValue('--comparison-before'))
  // The preview's clip paths follow its animated skew throughout the return.
  for (const property of ['--comparison-skew', '--comparison-revealed']) {
    image.style.setProperty(property, viewer.style.getPropertyValue(property))
  }
  const cardStyle = getComputedStyle(card)
  const cardTint = cardStyle.getPropertyValue('--comparison-before-tint').trim() || 'gray'
  image.style.setProperty('--comparison-before-tint', 'gray')
  return {
    image,
    centered: {
      '--comparison-preview-before': '50%',
      '--comparison-skew': cardStyle.getPropertyValue('--comparison-resting-skew').trim() || '0deg',
      '--comparison-revealed': '50%',
      '--comparison-before-tint': cardTint,
    },
  }
}

/** Both faces travel between the same centers, using uniform scales. */
export function containedReturnRect(
  media: Pick<MosaicRect, 'width' | 'height'>,
  bounds: MosaicRect,
): MosaicRect {
  const scale = Math.min(
    bounds.width / media.width,
    bounds.height / media.height,
  )
  const width = media.width * scale
  const height = media.height * scale
  return {
    left: bounds.left + (bounds.width - width) / 2,
    top: bounds.top + (bounds.height - height) / 2,
    width,
    height,
  }
}

export function viewerReturnGeometry(from: MosaicRect, to: MosaicRect) {
  return {
    outgoing: containedReturnRect(from, to),
    incoming: containedReturnRect(to, from),
  }
}

/** Append both faces to the existing reversible clock; never create a second owner. */
export function addReturnCrossfade(
  timeline: gsap.core.Timeline,
  outgoing: HTMLElement,
  incoming: HTMLElement,
  duration: number,
  ease: gsap.TweenVars['ease'],
) {
  timeline.fromTo(
    outgoing,
    { opacity: 1 },
    { opacity: 0, duration, ease, immediateRender: false },
    0,
  )
  timeline.fromTo(
    incoming,
    { opacity: 0, transform: incoming.style.transform },
    { opacity: 1, transform: 'none', duration, ease, immediateRender: false },
    0,
  )
}
