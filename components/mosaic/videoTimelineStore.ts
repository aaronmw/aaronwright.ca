import { readVideoBuffer } from '../portfolio/presentation/videoBuffer'
import type { MosaicSegment } from './types'
import { MOSAIC_SEGMENT_FADE_SECONDS, segmentFadeColor, segmentOpacity } from './videoLoop'

const events = [
  'loadedmetadata',
  'durationchange',
  'timeupdate',
  'progress',
  'play',
  'playing',
  'waiting',
  'canplay',
  'pause',
  'ended',
  'emptied',
  'error',
  'seeked',
]
const emptySnapshot = JSON.stringify({
  currentTime: 0,
  duration: 0,
  paused: true,
  buffering: false,
  ended: false,
  buffered: [],
})

/** Publish the requested time immediately, and let each video seek finish
 * before asking the decoder for the latest position. */
export function createVideoTimelineStore(slide: Element | null | undefined, fadeOut?: MosaicSegment) {
  let snapshot = emptySnapshot
  let pending: { video: HTMLVideoElement; time: number } | null = null
  const listeners = new Set<() => void>()
  let frame: number | undefined

  // The viewer plays the complete recording at normal speed. Share the card's
  // fade curve and colour, keeping the replay button outside the effect.
  function paintEnd(video: HTMLVideoElement) {
    frame = undefined
    if (!fadeOut?.fadeOut || !Number.isFinite(video.duration)) return
    const segment = { ...fadeOut, start: 0, end: video.duration, speed: 1, fadeIn: false }
    const time = video.ended ? video.duration : video.currentTime
    const opacity = segmentOpacity(time, segment)
    const darken = `brightness(${opacity})`
    video.style.filter = opacity === 1 ? '' : segmentFadeColor(time, segment) === 'white'
      ? `invert(1) ${darken} invert(1)`
      : darken
    // Native timeupdate events are too sparse for the last half-second.
    if (!video.paused && !video.ended && video.duration - time <= 2 * MOSAIC_SEGMENT_FADE_SECONDS)
      frame = requestAnimationFrame(() => paintEnd(video))
  }

  function update(event?: Event) {
    const video = slide?.querySelector('video')
    if (pending?.video !== video || event?.type === 'emptied' || event?.type === 'error') {
      pending = null
    }
    const time = pending?.time ?? video?.currentTime
    if (pending && !pending.video.seeking) {
      pending.video.currentTime = pending.time
      pending = null
    }
    if (frame !== undefined) cancelAnimationFrame(frame)
    if (fadeOut?.fadeOut && video) paintEnd(video)
    const next = video
      ? JSON.stringify({
          currentTime: time,
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          paused: video.paused,
          buffering: !video.paused && !video.ended && !video.error && video.readyState < 3,
          ended: video.ended,
          buffered: readVideoBuffer(video),
        })
      : emptySnapshot
    if (next !== snapshot) {
      snapshot = next
      listeners.forEach(notify => notify())
    }
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => emptySnapshot,
    seek(time: number) {
      const video = slide?.querySelector('video')
      if (!video || !Number.isFinite(video.duration) || !Number.isFinite(time)) return
      pending = { video, time: Math.max(0, Math.min(time, video.duration)) }
      update()
    },
    subscribe(notify: () => void) {
      listeners.add(notify)
      if (listeners.size === 1) {
        // Capture media events from the plugin's video, including late mounts.
        events.forEach(event => slide?.addEventListener(event, update, { capture: true }))
        update()
      }
      return () => {
        listeners.delete(notify)
        if (listeners.size) return
        events.forEach(event => slide?.removeEventListener(event, update, { capture: true }))
        if (frame !== undefined) cancelAnimationFrame(frame)
        if (fadeOut?.fadeOut) slide?.querySelector('video')?.style.removeProperty('filter')
        pending = null
      }
    },
  }
}
