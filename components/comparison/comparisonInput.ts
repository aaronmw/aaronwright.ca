import { isMediaDrag } from '../portfolio/presentation/mediaGesture'

/** Percentages use the image width. Increasing x reveals Before, which is on the left. */
export function comparisonDividerGeometry(
  center: number,
  angle: number,
  lean: number,
  ratio: number,
  openingSkew?: number,
) {
  // Smoothstep keeps rotation continuous through the midpoint and into either edge.
  const t = Math.max(0, 1 - Math.abs(center - 50) / 50)
  const weight = t * t * (3 - 2 * t)
  const skew = openingSkew ?? (weight === 0 ? 0 : (lean - angle) * weight)
  const slope = Math.tan((skew * Math.PI) / 180)
  const edgeOffset = (50 * slope) / ratio
  const low = center - Math.abs(edgeOffset)
  const high = center + Math.abs(edgeOffset)
  const clamp = (x: number) => Math.max(0, Math.min(100, x))
  let revealed = clamp(center)
  if (high > low && (low < 0 || high > 100)) {
    // Mean visible width over the rows, including fully covered and empty rows.
    const start = clamp(low)
    const end = clamp(high)
    const partialArea = ((end - start) * (end + start)) / 2
    const fullArea = 100 * Math.max(0, high - Math.max(100, low))
    revealed = (partialArea + fullArea) / (high - low)
  }
  const revealedSide = low >= 100 ? 'before' as const : high <= 0 ? 'after' as const : null
  return { skew, slope, edgeOffset, center, revealed, revealedSide }
}

/** Image-relative range for two centred rails with different widths. */
export function comparisonInputBounds(
  imageWidth: number,
  controlWidth: number,
) {
  const min = Math.min(0, (1 - controlWidth / imageWidth) * 50)
  return { min, max: 100 - min }
}

function createDragTilt(max: number, change: (angle: number) => void) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let lag = 0
  let angle = 0
  let frame = 0
  let previousTime = 0
  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    lag = 0
    if (angle !== 0) change(0)
    angle = 0
  }
  function tick(now: number) {
    const elapsed = Math.max(0, now - previousTime)
    previousTime = now
    // A trailing point follows the handle. Its distance from the handle
    // measures horizontal speed and naturally decays when movement stops.
    const target = -max * Math.tanh(lag / 60)
    angle += (target - angle) * -Math.expm1(-elapsed / 28)
    lag *= Math.exp(-elapsed / 60)
    if (Math.abs(lag) < 0.1 && Math.abs(angle) < 0.02) return reset()
    change(angle)
    frame = requestAnimationFrame(tick)
  }
  reduced.addEventListener('change', reset)
  return {
    move(distance: number) {
      if (!distance || reduced.matches) return
      lag += distance
      if (!frame) {
        previousTime = performance.now()
        frame = requestAnimationFrame(tick)
      }
    },
    release() {
      lag = 0
    },
    reset,
    destroy() {
      reduced.removeEventListener('change', reset)
      reset()
    },
  }
}

/** The image accepts mouse presses. Touch and pen drags start on the divider. */
export function bindComparisonRange(
  input: HTMLInputElement,
  frame: HTMLElement,
  value: () => number,
  change: (value: number) => void,
  tilt?: { max: number; change: (angle: number) => void },
  grabSurface: HTMLElement = input,
  onGrab?: () => void,
  onRelease?: (value: number) => void,
) {
  const page = input.ownerDocument
  const lean =
    tilt && tilt.max > 0 ? createDragTilt(tilt.max, tilt.change) : undefined
  let drag: {
    id: number
    width: number
    position: (clientX: number) => number
    target: number
    lastValue: number
  } | null = null
  let pickupFrame = 0
  let imagePress: PointerEvent | null = null
  function paint(next: number) {
    if (!drag || next === drag.lastValue) return
    lean?.move(((next - drag.lastValue) * drag.width) / 100)
    drag.lastValue = next
    change(next)
  }
  function release() {
    if (!drag) return
    if (pickupFrame) cancelAnimationFrame(pickupFrame)
    pickupFrame = 0
    const id = drag.id
    drag = null
    lean?.release()
    if (input.hasPointerCapture(id)) input.releasePointerCapture(id)
  }
  function finish() {
    imagePress = null
    if (!drag) return
    const releasedValue = drag.lastValue
    release()
    if (!input.disabled) onRelease?.(releasedValue)
  }
  function visibilityChanged() {
    if (page.hidden) finish()
  }
  function down(event: PointerEvent) {
    if (input.disabled || drag || !event.isPrimary || event.button !== 0) return
    if (event.currentTarget === frame) {
      if (event.pointerType !== 'mouse') return
      const target = (event.target as HTMLElement).closest('button')
      if (target) {
        // Keep a fullscreen click on the button until the mouse actually drags.
        event.stopPropagation()
        target.setPointerCapture(event.pointerId)
        imagePress = event
        return
      }
    }
    grab(event)
  }
  function trackImagePress(event: PointerEvent) {
    if (imagePress?.pointerId !== event.pointerId) return
    if (event.type === 'pointermove' && event.buttons === 1 && !input.disabled) {
      if (!isMediaDrag(event.clientX - imagePress.clientX, event.clientY - imagePress.clientY)) return
      grab(event)
    }
    imagePress = null
  }
  function grab(event: PointerEvent) {
    const mouse = event.pointerType === 'mouse'
    const { width, left } = frame.getBoundingClientRect()
    if (!width) return
    event.preventDefault()
    event.stopPropagation()
    onGrab?.()
    input.focus({ preventScroll: true })
    const startValue = value()
    const min = Number(input.min || 0)
    const max = Number(input.max || 100)
    const offset = mouse ? 0 : startValue - ((event.clientX - left) * 100) / width
    function position(clientX: number) {
      const x = ((clientX - left) * 100) / width
      if (x <= min) return min
      if (x >= max) return max
      return Math.max(min, Math.min(max, x + offset))
    }
    drag = {
      id: event.pointerId,
      width,
      position,
      target: position(event.clientX),
      lastValue: startValue,
    }
    input.setPointerCapture(event.pointerId)
    if (!mouse || drag.target === startValue) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    if (reduced.matches) return paint(drag.target)
    const start = performance.now()
    function approach(now: number) {
      if (!drag) return
      const progress = Math.min(1, Math.max(0, (now - start) / 160))
      if (progress === 1 || reduced.matches) {
        pickupFrame = 0
        paint(drag.target)
      } else {
        paint(drag.target + (startValue - drag.target) * (1 - progress) ** 3)
        pickupFrame = requestAnimationFrame(approach)
      }
    }
    pickupFrame = requestAnimationFrame(approach)
  }
  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    event.stopPropagation()
    if (input.disabled) return release()
    // A second mouse button can open a native menu and swallow the release.
    // Only track movement while the left button alone is held.
    if (event.pointerType === 'mouse' && event.buttons !== 1) return finish()
    drag.target = drag.position(event.clientX)
    if (!pickupFrame) paint(drag.target)
  }
  function end(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    event.stopPropagation()
    if (event.type === 'pointerup' && event.pointerType === 'mouse' && event.button === 0 && !input.disabled) {
      paint(drag.position(event.clientX))
    }
    finish()
  }
  function key(event: KeyboardEvent) {
    lean?.reset()
    if (event.key !== 'Escape') event.stopPropagation()
  }
  grabSurface.addEventListener('pointerdown', down)
  frame.addEventListener('pointerdown', down)
  const imageEvents = ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const
  for (const type of imageEvents) frame.addEventListener(type, trackImagePress)
  input.addEventListener('pointermove', move)
  input.addEventListener('pointerup', end)
  input.addEventListener('pointercancel', end)
  input.addEventListener('lostpointercapture', end)
  input.addEventListener('keydown', key)
  page.addEventListener('contextmenu', finish, true)
  page.addEventListener('visibilitychange', visibilityChanged)
  page.defaultView?.addEventListener('blur', finish)
  return () => {
    release()
    lean?.destroy()
    grabSurface.removeEventListener('pointerdown', down)
    frame.removeEventListener('pointerdown', down)
    for (const type of imageEvents) frame.removeEventListener(type, trackImagePress)
    input.removeEventListener('pointermove', move)
    input.removeEventListener('pointerup', end)
    input.removeEventListener('pointercancel', end)
    input.removeEventListener('lostpointercapture', end)
    input.removeEventListener('keydown', key)
    page.removeEventListener('contextmenu', finish, true)
    page.removeEventListener('visibilitychange', visibilityChanged)
    page.defaultView?.removeEventListener('blur', finish)
  }
}
