/** Wait for the actual flattening transition; abort also clears all listeners. */
export function prepareGallerySurface(
  surface: HTMLElement,
  signal: AbortSignal,
) {
  return new Promise<boolean>(resolve => {
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let finished = false
    function finish(ready: boolean) {
      if (finished) return
      finished = true
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      resolve(ready)
    }
    function abort() {
      finish(false)
    }
    if (signal.aborted) {
      finish(false)
      return
    }
    signal.addEventListener('abort', abort, { once: true })
    frame = requestAnimationFrame(() => {
      const animations = surface.getAnimations()
      Promise.all(
        animations.map(animation => animation.finished.catch(() => undefined)),
      ).then(() => finish(!signal.aborted))
      // A backgrounded tab or interrupted CSS transition must not trap the UI.
      timer = setTimeout(() => finish(false), 700)
    })
  })
}
