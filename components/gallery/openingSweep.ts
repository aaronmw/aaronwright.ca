import { gsap, sweepRevealEase } from '../mosaic/motion'
import { cloneComparisonPreview } from '../comparison/snapshot'

type DividerPosition = { value: number; skew: number; logoOffset: number }

function paintDivider(frame: HTMLElement, { value, skew, logoOffset }: DividerPosition) {
  frame.style.setProperty('--comparison-preview-before', `${value}%`)
  frame.style.setProperty('--comparison-skew', `${skew}deg`)
  frame.style.setProperty('--comparison-preview-logo-offset', String(logoOffset))
}

/** Capture the painted angle even when the hover sweep hasn't started or is paused. */
function clickedDivider(card: HTMLElement) {
  const divider = card.querySelector<HTMLElement>('[data-comparison-divider]')
  const width = parseFloat(getComputedStyle(card).width)
  if (!divider || !width) return
  const clocks = card.getAnimations().flatMap(animation =>
    animation.playState === 'running' && typeof animation.currentTime === 'number'
      ? [{ animation, time: animation.currentTime }]
      : [],
  )
  const style = getComputedStyle(divider)
  const x = parseFloat(style.left)
  const slope = style.transform === 'none' ? 0 : new DOMMatrixReadOnly(style.transform).c
  if (!Number.isFinite(x) || (!clocks.length && slope === 0)) return

  // The return to rest is a CSS transition while the sweep keyframes are paused.
  // At the first frame there may be no earlier position to sample.
  const sampleMs = clocks.length ? Math.min(4, ...clocks.map(clock => clock.time)) : 0
  let velocity = 0
  if (sampleMs > 0) {
    try {
      for (const { animation, time } of clocks) animation.currentTime = time - sampleMs
      const previousX = parseFloat(getComputedStyle(divider).left)
      if (Number.isFinite(previousX)) velocity = 100 * (x - previousX) / width * (1000 / sampleMs)
    } finally {
      for (const { animation, time } of clocks) animation.currentTime = time
    }
  }
  return {
    value: Math.max(0, Math.min(100, 100 * x / width)),
    skew: Math.atan(slope) * 180 / Math.PI,
    velocity,
  }
}

/** The card, expanding preview and interactive viewer take turns painting one tween. */
export function startOpeningSweep(tile: HTMLElement, duration: number) {
  const card = tile.querySelector<HTMLElement>('[data-comparison-state="ready"]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (!card || reduced.matches) return
  const clicked = clickedDivider(card)
  if (!clicked) return

  const position = { value: clicked.value, skew: clicked.skew, logoOffset: 0 }
  let paint = (current: DividerPosition) => paintDivider(card, current)
  const restoreCard = () => {
    card.style.removeProperty('--comparison-preview-before')
    card.style.removeProperty('--comparison-skew')
    card.style.removeProperty('--comparison-preview-logo-offset')
  }
  paint(position)
  let tween = gsap.to(position, {
    value: 100,
    logoOffset: 1,
    skew: 0,
    duration,
    ease: duration > 0 && clicked.value < 100 ? sweepRevealEase(clicked.value, clicked.velocity, duration) : 'none',
    onUpdate: () => paint(position),
  })
  function finishIfReduced() {
    if (reduced.matches) tween.progress(1)
  }
  reduced.addEventListener('change', finishIfReduced)

  return {
    preview() {
      const image = cloneComparisonPreview(card)
      return {
        image,
        start() {
          paint = current => paintDivider(image, current)
          paint(position)
          restoreCard()
        },
      }
    },
    redirectPreview(expanded: boolean, remaining: number) {
      tween.kill()
      tween = gsap.to(position, {
        value: expanded ? 100 : 50,
        logoOffset: expanded ? 1 : 0,
        skew: expanded ? 0 : parseFloat(getComputedStyle(card).getPropertyValue('--comparison-resting-skew')) || 0,
        duration: remaining,
        ease: 'power2.inOut',
        onUpdate: () => paint(position),
      })
    },
    handoff(render: (current: DividerPosition) => void) {
      reduced.removeEventListener('change', finishIfReduced)
      paint = render
      paint(position)
      restoreCard()
      return tween
    },
    cancel() {
      reduced.removeEventListener('change', finishIfReduced)
      tween.kill()
      restoreCard()
    },
  }
}

export type OpeningSweep = NonNullable<ReturnType<typeof startOpeningSweep>>
