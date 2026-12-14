import { readVideoBuffer } from '../portfolio/presentation/videoBuffer'

const events = [
  'loadedmetadata',
  'durationchange',
  'timeupdate',
  'progress',
  'play',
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
  ended: false,
  buffered: [],
})

/** Publish the requested time immediately, and let each video seek finish
 * before asking the decoder for the latest position. */
export function createVideoTimelineStore(slide: Element | null | undefined) {
  let snapshot = emptySnapshot
  let pending: { video: HTMLVideoElement; time: number } | null = null
  const listeners = new Set<() => void>()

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
    const next = video
      ? JSON.stringify({
          currentTime: time,
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          paused: video.paused,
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
        pending = null
      }
    },
  }
}
