'use client'

import { cn } from '@/lib/cn'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { PortfolioIcon } from '../portfolio/presentation/PortfolioIcon'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import { MosaicViewerButton } from './MosaicViewerButton'
import { VideoScrubber } from '../portfolio/presentation/VideoScrubber'
import { createVideoTimelineStore } from './videoTimelineStore'
import type { MosaicSegment } from './types'
import styles from './MosaicViewer.module.css'

export function MosaicVideoControls({
  label,
  fadeOut,
  disabled,
}: {
  label: string
  fadeOut?: MosaicSegment
  disabled: boolean
}) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const [playbackFlash, setPlaybackFlash] = useState<{
    id: number
    paused: boolean
  } | null>(null)
  const slide = root?.closest('.yarl__slide')
  const getVideo = () => slide?.querySelector('video')
  const store = useMemo(
    () => createVideoTimelineStore(root?.closest('.yarl__slide'), fadeOut),
    [root, fadeOut],
  )
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )
  const timeline = JSON.parse(snapshot)
  const videoContainer = getVideo()?.parentElement
  const action = timeline.ended ? 'replay' : timeline.paused ? 'play' : 'pause'
  const showFlash = playbackFlash?.paused === timeline.paused

  function togglePlayback() {
    const video = getVideo()
    if (!video) return
    setPlaybackFlash(null)
    if (video.paused || video.ended) void video.play().catch(() => undefined)
    else video.pause()
  }

  useEffect(() => {
    if (!slide || disabled) return
    let active = true
    let revision = 0
    const toggleVideo = (event: Event) => {
      if (!(event.target instanceof HTMLVideoElement)) return
      const video = event.target
      revision += 1
      const id = revision
      if (video.paused || video.ended) {
        setPlaybackFlash(null)
        void video
          .play()
          .then(() => {
            if (active && revision === id && !video.paused)
              setPlaybackFlash({ id, paused: false })
          })
          .catch(() => undefined)
      } else {
        video.pause()
        setPlaybackFlash({ id, paused: true })
      }
    }
    const clearFlash = () => {
      revision += 1
      setPlaybackFlash(null)
    }
    // Capture also handles a plugin video that mounts after the controls.
    slide.addEventListener('click', toggleVideo, true)
    slide.addEventListener('ended', clearFlash, true)
    return () => {
      active = false
      slide.removeEventListener('click', toggleVideo, true)
      slide.removeEventListener('ended', clearFlash, true)
    }
  }, [slide, disabled])

  return (
    <div
      ref={setRoot}
      className={cn(styles.videoControls, 'pointer-events-none absolute z-1 flex h-control')}
      data-viewer-chrome
      onPointerDown={event => event.stopPropagation()}
      onKeyDown={event => {
        if (event.key !== 'Escape') event.stopPropagation()
      }}
    >
      {!disabled && videoContainer && timeline.buffering && createPortal(<MediaPlaceholder overlay />, videoContainer)}
      {!disabled && !timeline.buffering &&
        videoContainer &&
        (timeline.ended || showFlash) &&
        createPortal(
          timeline.ended ? (
            <MosaicViewerButton
              className={styles.videoReplay}
              action="replay"
              onClick={togglePlayback}
            />
          ) : (
            <span
              key={playbackFlash?.id}
              className={cn(styles.videoPlaybackFlash, 'pointer-events-none absolute inset-0 grid place-items-center')}
              aria-hidden="true"
            >
              <PortfolioIcon
                name={playbackFlash?.paused ? 'circlePause' : 'circlePlay'}
                inline
                className={cn(styles.videoPlaybackIcon, 'leading-none')}
              />
            </span>
          ),
          videoContainer,
        )}
      <MosaicViewerButton
        className="pointer-events-auto"
        action={action}
        disabled={disabled}
        onClick={togglePlayback}
      />
      <VideoScrubber
        className="pointer-events-auto relative min-w-0 flex-1"
        label={`Seek through ${label}`}
        currentTime={timeline.currentTime}
        duration={disabled ? 0 : timeline.duration}
        buffered={timeline.buffered}
        onScrub={store.seek}
      />
    </div>
  )
}
