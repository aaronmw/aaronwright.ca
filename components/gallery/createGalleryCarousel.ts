import { createGalleryDrag } from './drag'

export type GalleryView = {
  center: number
  visible: number[]
  dragging: boolean
}

/** One owner for pointer capture, scrolling, observers, frames and wheel timers. */
export function createGalleryCarousel(
  viewport: HTMLElement,
  options: {
    count: number
    locked: () => boolean
    onDragStart: () => void
    onChange: (view: GalleryView) => void
  },
) {
  const drag = createGalleryDrag()
  let frame = 0
  let wheelTimer: ReturnType<typeof setTimeout> | undefined
  let wheelTarget: number | null = null
  let scrollTarget: number | null = null
  let targetIndex: number | null = null
  let dragging = false
  let destroyed = false
  let center = 0
  const cards = () =>
    Array.from(viewport.querySelectorAll<HTMLElement>('[data-gallery-slot]'))

  function clearWheel() {
    clearTimeout(wheelTimer)
    wheelTimer = undefined
    wheelTarget = null
  }
  function scrollTo(left: number, instant = false) {
    if (destroyed) return
    // Keep native snapping suspended through the whole animated settle. Restoring
    // it before scrollTo lets the browser re-snap before the animation starts.
    viewport.dataset.scrolling = 'true'
    scrollTarget = Math.max(
      0,
      Math.min(viewport.scrollWidth - viewport.clientWidth, left),
    )
    viewport.scrollTo({
      left: scrollTarget,
      behavior:
        instant || matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
    })
    schedule()
  }
  function goTo(index: number, instant = false) {
    if (destroyed) return
    clearWheel()
    targetIndex = Math.max(0, Math.min(options.count - 1, index))
    const card = cards()[targetIndex]
    if (!card) return
    scrollTo(
      card.offsetLeft + card.offsetWidth / 2 - viewport.clientWidth / 2,
      instant,
    )
  }
  function nearestIndex(left: number) {
    let nearest = 0
    let distance = Infinity
    cards().forEach((card, index) => {
      const next = Math.abs(
        card.offsetLeft +
          card.offsetWidth / 2 -
          left -
          viewport.clientWidth / 2,
      )
      if (next < distance) {
        nearest = index
        distance = next
      }
    })
    return nearest
  }
  function sample() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    if (destroyed) return
    const left = viewport.scrollLeft
    const right = left + viewport.clientWidth
    center = nearestIndex(left)
    const visible: number[] = []
    cards().forEach((card, index) => {
      const start = card.offsetLeft
      const end = start + card.offsetWidth
      if (end > left && start < right) visible.push(index)
    })
    if (
      !dragging &&
      wheelTimer === undefined &&
      scrollTarget !== null &&
      Math.abs(left - scrollTarget) < 1
    ) {
      scrollTarget = null
      targetIndex = null
      delete viewport.dataset.scrolling
    }
    options.onChange({ center, visible, dragging })
  }
  function schedule() {
    if (!frame && !destroyed) frame = requestAnimationFrame(sample)
  }
  function settle() {
    const target = nearestIndex(wheelTarget ?? viewport.scrollLeft)
    goTo(target)
    sample()
  }
  function finish(event?: PointerEvent) {
    const id = drag.pointerId
    const moved = drag.end(event?.pointerId)
    if (drag.pointerId !== null) return
    const wasDragging = dragging
    if (wasDragging) viewport.dataset.scrolling = 'true'
    dragging = false
    delete viewport.dataset.dragging
    if (id !== null && viewport.hasPointerCapture(id))
      viewport.releasePointerCapture(id)
    if (!wasDragging) return
    if (moved) settle()
    else schedule()
  }
  function down(event: PointerEvent) {
    if (event.pointerType !== 'mouse') {
      clearWheel()
      scrollTarget = null
      targetIndex = null
      delete viewport.dataset.scrolling
      return
    }
    if (
      options.locked() ||
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      !event.isPrimary
    )
      return
    clearWheel()
    drag.start(event.pointerId, event.clientX, viewport.scrollLeft)
  }
  function move(event: PointerEvent) {
    const left = drag.move(event.pointerId, event.clientX)
    if (left === null) return
    if (options.locked()) {
      finish()
      return
    }
    event.preventDefault()
    if (!dragging) {
      dragging = true
      options.onDragStart()
      viewport.dataset.dragging = 'true'
      viewport.setPointerCapture(event.pointerId)
    }
    scrollTarget = null
    targetIndex = null
    viewport.scrollTo({ left, behavior: 'instant' })
    schedule()
  }
  function click(event: MouseEvent) {
    if ((event.detail !== 0 && drag.consumeClick()) || options.locked()) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  function wheel(event: WheelEvent) {
    if (options.locked()) {
      if (!event.ctrlKey) event.preventDefault()
      return
    }
    if (event.ctrlKey) return
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
      clearWheel()
      scrollTarget = null
      targetIndex = null
      delete viewport.dataset.scrolling
      return
    }
    event.preventDefault()
    targetIndex = null
    viewport.dataset.scrolling = 'true'
    const multiplier =
      event.deltaMode === 1
        ? 16
        : event.deltaMode === 2
          ? viewport.clientWidth
          : 1
    wheelTarget = Math.max(
      0,
      Math.min(
        viewport.scrollWidth - viewport.clientWidth,
        (wheelTarget ?? viewport.scrollLeft) + event.deltaY * multiplier,
      ),
    )
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => {
      wheelTimer = undefined
      settle()
    }, 140)
    scrollTo(wheelTarget)
  }
  function refresh() {
    if (drag.pointerId !== null || wheelTimer !== undefined) return
    goTo(targetIndex ?? center, options.locked())
    schedule()
  }
  const observer = new ResizeObserver(refresh)
  observer.observe(viewport)
  if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
  const blur = () => finish()
  viewport.addEventListener('scroll', schedule, { passive: true })
  viewport.addEventListener('pointerdown', down)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  viewport.addEventListener('lostpointercapture', finish)
  viewport.addEventListener('click', click, true)
  viewport.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('blur', blur)
  sample()
  return {
    goTo,
    refresh,
    destroy() {
      destroyed = true
      clearWheel()
      scrollTarget = null
      if (frame) cancelAnimationFrame(frame)
      observer.disconnect()
      viewport.removeEventListener('scroll', schedule)
      viewport.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      viewport.removeEventListener('lostpointercapture', finish)
      viewport.removeEventListener('click', click, true)
      viewport.removeEventListener('wheel', wheel)
      window.removeEventListener('blur', blur)
      const id = drag.pointerId
      drag.end()
      if (id !== null && viewport.hasPointerCapture(id))
        viewport.releasePointerCapture(id)
      delete viewport.dataset.dragging
      delete viewport.dataset.scrolling
    },
  }
}
