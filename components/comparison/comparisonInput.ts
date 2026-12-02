/** Percentages use the image width. Increasing x reveals Before, which is on the left. */
export function comparisonDividerGeometry(
  center: number,
  angle: number,
  lean: number,
  ratio: number,
) {
  // Smoothstep keeps rotation continuous through the midpoint and into either edge.
  const t = Math.max(0, 1 - Math.abs(center - 50) / 50)
  const weight = t * t * (3 - 2 * t)
  const skew = weight === 0 ? 0 : (lean - angle) * weight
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
  return { skew, slope, edgeOffset, center, revealed }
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

/** Native keyboard semantics, with pointer ownership limited to the divider. */
export function bindComparisonRange(
  input: HTMLInputElement,
  frame: HTMLElement,
  value: () => number,
  change: (value: number) => void,
  tilt?: { max: number; change: (angle: number) => void },
  grabSurface: HTMLElement = input,
) {
  const lean =
    tilt && tilt.max > 0 ? createDragTilt(tilt.max, tilt.change) : undefined
  let drag: {
    id: number
    x: number
    width: number
    left: number
    value: number
    lastValue: number
    min: number
    max: number
  } | null = null
  function release() {
    if (!drag) return
    const id = drag.id
    drag = null
    lean?.release()
    if (input.hasPointerCapture(id)) input.releasePointerCapture(id)
  }
  function down(event: PointerEvent) {
    if (input.disabled || drag || !event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    input.focus({ preventScroll: true })
    const { width, left } = frame.getBoundingClientRect()
    if (!width) return
    const startValue = value()
    drag = {
      id: event.pointerId,
      x: event.clientX,
      width,
      left,
      value: startValue,
      lastValue: startValue,
      min: Number(input.min || 0),
      max: Number(input.max || 100),
    }
    input.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    event.stopPropagation()
    if (input.disabled) return release()
    // Preserve the grab offset in motion, but let either screen edge reach its
    // endpoint even when the user grabbed an off-centre part of the handle.
    const position = ((event.clientX - drag.left) * 100) / drag.width
    const relative = drag.value + ((event.clientX - drag.x) * 100) / drag.width
    const next =
      position <= drag.min
        ? drag.min
        : position >= drag.max
          ? drag.max
          : Math.max(drag.min, Math.min(drag.max, relative))
    lean?.move(((next - drag.lastValue) * drag.width) / 100)
    drag.lastValue = next
    change(next)
  }
  function end(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    event.stopPropagation()
    release()
  }
  function key(event: KeyboardEvent) {
    lean?.reset()
    if (event.key !== 'Escape') event.stopPropagation()
  }
  grabSurface.addEventListener('pointerdown', down)
  input.addEventListener('pointermove', move)
  input.addEventListener('pointerup', end)
  input.addEventListener('pointercancel', end)
  input.addEventListener('lostpointercapture', end)
  input.addEventListener('keydown', key)
  return () => {
    release()
    lean?.destroy()
    grabSurface.removeEventListener('pointerdown', down)
    input.removeEventListener('pointermove', move)
    input.removeEventListener('pointerup', end)
    input.removeEventListener('pointercancel', end)
    input.removeEventListener('lostpointercapture', end)
    input.removeEventListener('keydown', key)
  }
}
