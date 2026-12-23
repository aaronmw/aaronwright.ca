type Preparation = { signal: AbortSignal; current: () => boolean }
const visualWaitMs = 1500

export async function prepareMosaicViewerVideo(
  video: HTMLVideoElement,
  { target, signal, current }: Preparation & { target?: number },
) {
  if (!current() || signal.aborted) return
  video.preload = 'auto'
  if (video.readyState < 1) {
    await new Promise<void>(resolve => {
      const done = () => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', done)
        video.removeEventListener('loadedmetadata', done)
        video.removeEventListener('error', done)
        resolve()
      }
      const timer = setTimeout(done, 1500)
      signal?.addEventListener('abort', done, { once: true })
      video.addEventListener('loadedmetadata', done, { once: true })
      video.addEventListener('error', done, { once: true })
      if (video.networkState !== video.NETWORK_LOADING) video.load()
    })
  }
  if (!current() || signal.aborted) return
  if (
    target !== undefined &&
    Number.isFinite(video.duration) &&
    target < video.duration
  ) {
    try {
      video.currentTime = target
    } catch {
      /* Retain the captured poster on failure. */
    }
  }
  // WebKit requires queued playback to settle some seeks. Keep it masked until
  // an actual frame arrives, matching the background controller's handoff.
  await new Promise<void>(resolve => {
    let frame: number | undefined
    const done = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', done)
      if (frame !== undefined) video.cancelVideoFrameCallback(frame)
      resolve()
    }
    const timer = setTimeout(done, 1500)
    signal?.addEventListener('abort', done, { once: true })
    if (typeof video.requestVideoFrameCallback === 'function') {
      const presented: VideoFrameRequestCallback = (_now, metadata) => {
        frame = undefined
        if (
          !current() ||
          signal.aborted ||
          (!video.seeking &&
            (target === undefined || metadata.mediaTime >= target - 0.05))
        )
          done()
        else frame = video.requestVideoFrameCallback(presented)
      }
      frame = video.requestVideoFrameCallback(presented)
    } else if (video.readyState >= 2 && !video.seeking) {
      done()
    }
    void video.play().then(() => {
      // The caller pauses on close. A stale play promise must not pause the
      // same element after a newer request has already reopened it.
      if (!current() || signal.aborted) return
      if (typeof video.requestVideoFrameCallback !== 'function') done()
    }, done)
  })
}

/** A video element can be mounted long before it has anything to paint. */
async function waitForVideoPixels(video: HTMLVideoElement, signal: AbortSignal) {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA || signal.aborted) return
  const poster = new Image()
  const events = new AbortController()
  await new Promise<void>(resolve => {
    const done = () => {
      events.abort()
      signal.removeEventListener('abort', done)
      resolve()
    }
    const fallback = () => {
      video.poster = '/portfolio/missing-media.svg'
      poster.src = video.poster
      void poster.decode().then(done, done)
    }
    const loadFrame = () => {
      if (events.signal.aborted) return
      if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) fallback()
      else {
        video.addEventListener('error', fallback, { capture: true, once: true, signal: events.signal })
        video.preload = 'auto'
        video.load()
      }
    }
    signal.addEventListener('abort', done, { once: true })
    video.addEventListener('loadeddata', done, { once: true, signal: events.signal })
    if (video.poster) {
      poster.src = video.poster
      void poster.decode().then(done, loadFrame)
    } else loadFrame()
  })
}

export async function waitForMosaicViewerVisual(
  viewer: HTMLElement,
  { signal, current, direct = false, switching = false }: Preparation & {
    direct?: boolean
    switching?: boolean
  },
) {
  // YARL can report entry before committing its measured slide or loaded-image state.
  if (!current() || signal.aborted) return
  // Switches need a real image or poster like cold links, but a stalled
  // download must not hold the outgoing snapshot over the whole document.
  if (switching) signal = AbortSignal.any([signal, AbortSignal.timeout(visualWaitMs)])
  const waitForPixels = direct || switching
  const visual = await new Promise<Element | undefined>(resolve => {
    const done = (element?: Element) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      observer.disconnect()
      resolve(element)
    }
    const cancel = () => done()
    const check = () => {
      if (!current() || signal.aborted) return cancel()
      if (waitForPixels && !viewer.querySelector('[data-project-details-dock]')) return
      const slide = viewer.querySelector('.yarl__slide_current')
      const element = slide?.querySelector(
        '[data-image-comparison]:not([data-comparison-state="loading"]), img.yarl__slide_image:not(.yarl__slide_image_loading), video, .yarl__slide_error',
      )
      if (element && element.getBoundingClientRect().width > 0) done(element)
    }
    const observer = new MutationObserver(check)
    // A card transition has a held source to fall back on. A cold URL has none.
    const timer = waitForPixels ? undefined : setTimeout(cancel, visualWaitMs)
    signal.addEventListener('abort', cancel, { once: true })
    observer.observe(viewer, { childList: true, subtree: true, attributes: true })
    check()
  })
  if (waitForPixels && visual instanceof HTMLVideoElement) await waitForVideoPixels(visual, signal)
}
