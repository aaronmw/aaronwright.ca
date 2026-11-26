/** Image-relative range for two centred rails with different widths. */
export function comparisonInputBounds(
  imageWidth: number,
  controlWidth: number,
) {
  const min = (1 - controlWidth / imageWidth) * 50
  return { min, max: 100 - min }
}

/** Native keyboard semantics, with pointer ownership limited to the divider. */
export function bindComparisonRange(
  input: HTMLInputElement,
  frame: HTMLElement,
  value: () => number,
  change: (value: number) => void,
) {
  let drag: {
    id: number
    x: number
    width: number
    left: number
    value: number
    min: number
    max: number
  } | null = null
  function release() {
    if (!drag) return
    const id = drag.id
    drag = null
    if (input.hasPointerCapture(id)) input.releasePointerCapture(id)
  }
  function down(event: PointerEvent) {
    if (input.disabled || drag || !event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    input.focus({ preventScroll: true })
    const { width, left } = frame.getBoundingClientRect()
    if (!width) return
    drag = {
      id: event.pointerId,
      x: event.clientX,
      width,
      left,
      value: value(),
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
    if (position <= drag.min) change(drag.min)
    else if (position >= drag.max) change(drag.max)
    else
      change(
        Math.max(
          drag.min,
          Math.min(
            drag.max,
            drag.value + ((event.clientX - drag.x) * 100) / drag.width,
          ),
        ),
      )
  }
  function end(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    event.stopPropagation()
    release()
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Escape') event.stopPropagation()
  }
  input.addEventListener('pointerdown', down)
  input.addEventListener('pointermove', move)
  input.addEventListener('pointerup', end)
  input.addEventListener('pointercancel', end)
  input.addEventListener('lostpointercapture', end)
  input.addEventListener('keydown', key)
  return () => {
    release()
    input.removeEventListener('pointerdown', down)
    input.removeEventListener('pointermove', move)
    input.removeEventListener('pointerup', end)
    input.removeEventListener('pointercancel', end)
    input.removeEventListener('lostpointercapture', end)
    input.removeEventListener('keydown', key)
  }
}
