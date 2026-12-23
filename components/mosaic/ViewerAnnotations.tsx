'use client'

import { cn } from '@/lib/cn'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactNode } from 'react'
import {
  isAnnotationVisibleAt,
  type AnnotationLocation,
  type AnnotationRect,
  type AnnotationScope,
  type SlideAnnotation,
} from './annotations'
import type { MosaicMedia, MosaicProject } from './types'
import { mediaCover } from './mediaClip'
import type { ImageComparisonProps } from '../comparison/ImageComparison'
import styles from './ViewerAnnotations.module.css'

type ComparisonSide = Exclude<AnnotationScope, 'slide'>
export type SelectedAnnotation = {
  mediaId: string
  scope: AnnotationScope
  id: string
  fromRegion: boolean
  request?: AnnotationLocation
}
export type SelectAnnotation = (
  scope: AnnotationScope,
  note: SlideAnnotation,
  fromRegion: boolean,
) => void
export type ViewerAuthoring = {
  project: MosaicProject
  media: MosaicMedia
  reveal: (side: ComparisonSide) => void
  getVideo: () => HTMLVideoElement | null
  targets: Record<AnnotationScope, HTMLDivElement | null>
}

export function useViewerAnnotations({
  media,
  enabled,
  authoring,
  reveal,
  openDock,
  request,
  finishRequest,
}: {
  media: MosaicMedia
  enabled: boolean
  authoring: boolean
  reveal: ViewerAuthoring['reveal']
  openDock: () => void
  request?: AnnotationLocation
  finishRequest?: (request: AnnotationLocation) => void
}) {
  const [slide, slideRef] = useState<HTMLDivElement | null>(null)
  const [before, beforeRef] = useState<HTMLDivElement | null>(null)
  const [after, afterRef] = useState<HTMLDivElement | null>(null)
  const [selected, setSelected] = useState<SelectedAnnotation | null>(null)
  if (selected && selected.mediaId !== media.id) setSelected(null)

  const source = useRef<HTMLVideoElement | null>(null)
  const waiting = useRef<{ mediaId: string; note: SlideAnnotation } | null>(
    null,
  )
  useLayoutEffect(
    () => () => {
      waiting.current = null
    },
    [media.id],
  )
  const bindVideo = useCallback(
    (video: HTMLVideoElement | null) => {
      source.current = video
      if (video && waiting.current?.mediaId === media.id) {
        openVideoAnnotation(video, waiting.current.note, false)
        waiting.current = null
      }
    },
    [media.id],
  )
  function clear() {
    if (request) finishRequest?.(request)
    waiting.current = null
    setSelected(null)
  }
  const select: SelectAnnotation = (scope, note, fromRegion) => {
    if (request) finishRequest?.(request)
    // Reading controls can select a note without covering the media.
    if (fromRegion) openDock()
    setSelected({ mediaId: media.id, scope, id: note.id, fromRegion })
    if (scope !== 'slide') reveal(scope)
    if (media.video) {
      if (source.current) openVideoAnnotation(source.current, note, fromRegion)
      else waiting.current = { mediaId: media.id, note }
    }
  }
  const targets = { slide, before, after }
  const target = request && targets[request.scope]
  const requestedNote = request && media.annotations?.[request.scope]?.find(note => note.id === request.noteId)
  const prepare = useEffectEvent((location: AnnotationLocation) => {
    openDock()
    if (location.scope !== 'slide') reveal(location.scope)
  })
  const discard = useEffectEvent((location: AnnotationLocation) => finishRequest?.(location))
  useEffect(() => {
    if (!request || !enabled || request.mediaId !== media.id) return
    if (!requestedNote) {
      discard(request)
      return
    }
    if (!target || target.dataset.annotationMedia !== media.id) return
    prepare(request)
    const ready = () => setSelected({
      mediaId: media.id, scope: request.scope, id: request.noteId, fromRegion: true, request,
    })
    if (media.video && source.current) return prepareVideoAnnotation(source.current, requestedNote, ready)
    if (!media.video) ready()
  }, [request, requestedNote, enabled, media.id, media.video, target])
  const visible = enabled && (authoring || Boolean(media.annotations))
  const refs = { before: beforeRef, after: afterRef }
  const renderSide: NonNullable<ImageComparisonProps['renderSideOverlay']> = (
    side,
    boundary,
  ) => (
    <AnnotationRegions
      media={media}
      scope={side}
      boundary={boundary}
      selected={selected}
      select={select}
      editorRef={authoring ? refs[side] : undefined}
    />
  )
  const slideRegions = (video: HTMLVideoElement | null) => (
    <AnnotationRegions
      media={media}
      scope="slide"
      video={video}
      selected={selected}
      select={select}
      editorRef={authoring ? slideRef : undefined}
    />
  )
  const frame = visible && !media.comparison && (
    media.video ? (
      <VideoAnnotationFrame key={media.id} bindVideo={bindVideo} cover={!!mediaCover(media.clip)}>
        {slideRegions}
      </VideoAnnotationFrame>
    ) : slideRegions(null)
  )
  return {
    targets,
    getVideo: () => source.current,
    selected,
    select,
    clear,
    frame,
    comparisonFrame: visible && media.comparison && Boolean(media.annotations?.slide?.length) && slideRegions(null),
    renderSide: visible ? renderSide : undefined,
  }
}

/** Fractions along the divider at the top and bottom of this source image. */
export type SideBoundary = { top: number; bottom: number }

export function regionOnVisibleSide(
  rect: AnnotationRect,
  side: ComparisonSide,
  line: SideBoundary,
) {
  const xAt = (y: number) => line.top + (line.bottom - line.top) * y
  const first = xAt(rect.y)
  const last = xAt(rect.y + rect.height)
  return side === 'before'
    ? rect.x < Math.max(first, last)
    : rect.x + rect.width > Math.min(first, last)
}

export function openVideoAnnotation(
  video: HTMLVideoElement,
  note: SlideAnnotation,
  fromRegion: boolean,
) {
  video.pause()
  if (
    !fromRegion &&
    note.time &&
    !isAnnotationVisibleAt(note, video.currentTime)
  )
    video.currentTime = note.time.start
}

/** A linked annotation opens once the recording has reached its saved time range. */
export function prepareVideoAnnotation(video: HTMLVideoElement, note: SlideAnnotation, ready: () => void) {
  function seek() {
    if (!video.readyState) return
    video.removeEventListener('loadedmetadata', seek)
    openVideoAnnotation(video, note, false)
    if (video.seeking) video.addEventListener('seeked', settle)
    else settle()
  }
  function settle() {
    cleanup()
    ready()
  }
  function cleanup() {
    video.removeEventListener('loadedmetadata', seek)
    video.removeEventListener('seeked', settle)
  }
  video.addEventListener('loadedmetadata', seek)
  if (!video.readyState && video.preload === 'none') {
    video.preload = 'metadata'
    if (video.networkState !== video.NETWORK_LOADING) video.load()
  }
  seek()
  return cleanup
}

const empty = () => ''
const idleSubscribe = () => () => {}

/** Notify React only when a source-frame boundary changes which regions can be used. */
function timedVisibility(
  video: HTMLVideoElement | null,
  notes: SlideAnnotation[] | undefined,
) {
  if (!video || !notes?.some(note => note.time))
    return { subscribe: idleSubscribe, getSnapshot: empty }
  const source = video
  const ranges = notes
  const visibility = (time: number) =>
    ranges.map(note => (isAnnotationVisibleAt(note, time) ? '1' : '0')).join('')
  let snapshot = visibility(source.currentTime)
  return {
    getSnapshot: () => snapshot,
    subscribe(notify: () => void) {
      let frame: number | undefined
      const update = (time: number) => {
        const next = visibility(time)
        if (snapshot === next) return
        snapshot = next
        notify()
      }
      function schedule() {
        if (
          source.paused ||
          frame !== undefined ||
          !source.requestVideoFrameCallback
        )
          return
        frame = source.requestVideoFrameCallback((_now, metadata) => {
          frame = undefined
          update(metadata.mediaTime)
          schedule()
        })
      }
      function sync() {
        update(source.currentTime)
        schedule()
      }
      const events = [
        'loadedmetadata',
        'play',
        'timeupdate',
        'seeking',
        'seeked',
        'pause',
        'ended',
      ]
      events.forEach(event => source.addEventListener(event, sync))
      sync()
      return () => {
        events.forEach(event => source.removeEventListener(event, sync))
        if (frame !== undefined) source.cancelVideoFrameCallback(frame)
      }
    },
  }
}

export function AnnotationRegions({
  media,
  scope,
  boundary,
  selected,
  select,
  editorRef,
  video = null,
}: {
  media: MosaicMedia
  scope: AnnotationScope
  boundary?: SideBoundary
  selected: SelectedAnnotation | null
  select: SelectAnnotation
  editorRef?: (node: HTMLDivElement | null) => void
  video?: HTMLVideoElement | null
}) {
  const notes = media.annotations?.[scope]
  const clock = useMemo(() => timedVisibility(video, notes), [video, notes])
  const visible = useSyncExternalStore(
    clock.subscribe,
    clock.getSnapshot,
    empty,
  )
  return (
    <div
      className="pointer-events-none absolute inset-0 isolate"
      data-annotation-scope={scope}
    >
      {notes?.map((note, index) => {
        if (note.time && visible[index] !== '1') return null
        if (
          scope !== 'slide' &&
          boundary &&
          !regionOnVisibleSide(note.rect, scope, boundary)
        )
          return null
        const { x, y, width, height } = note.rect
        return (
          <button
            key={note.id}
            type="button"
            className={cn(styles.region, 'pointer-events-auto absolute m-0 box-border cursor-pointer p-0 opacity-0')}
            style={{
              left: `${x * 100}%`,
              top: `${y * 100}%`,
              width: `${width * 100}%`,
              height: `${height * 100}%`,
            }}
            aria-label={note.title}
            aria-pressed={
              selected?.mediaId === media.id &&
              selected.scope === scope &&
              selected.id === note.id
            }
            onKeyDown={event => {
              if (event.key !== 'Escape') event.stopPropagation()
            }}
            onClick={event => {
              event.stopPropagation()
              select(scope, note, true)
            }}
          />
        )
      })}
      {editorRef && (
        <div
          className="pointer-events-none absolute inset-0"
          ref={editorRef}
          data-annotation-editor-target=""
          data-annotation-media={media.id}
        />
      )}
    </div>
  )
}

/** Centered object-fit: contain, including a recording whose decoded dimensions
 * differ from the dimensions supplied to the lightbox. */
export function containedPixels(
  box: { width: number; height: number },
  width: number,
  height: number,
) {
  if (!width || !height)
    return { x: 0, y: 0, width: box.width, height: box.height }
  const scale = Math.min(box.width / width, box.height / height)
  const w = width * scale
  const h = height * scale
  return {
    x: (box.width - w) / 2,
    y: (box.height - h) / 2,
    width: w,
    height: h,
  }
}

/** Anchor to the decoded video pixels throughout dock and carousel resizes. */
function VideoAnnotationFrame({
  bindVideo,
  cover,
  children,
}: {
  bindVideo: (video: HTMLVideoElement | null) => void
  cover: boolean
  children: (video: HTMLVideoElement | null) => ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  const [target, setTarget] = useState<HTMLVideoElement | null>(null)
  useLayoutEffect(() => {
    const layer = frame.current
    const container = layer?.closest<HTMLElement>('.yarl__slide')
    if (!layer || !container) return
    let visual: HTMLVideoElement | null = null
    function measure() {
      if (!visual || !layer || !container) return
      const rect = visual.getBoundingClientRect()
      const parent = container.getBoundingClientRect()
      const pixels = cover
        ? { x: 0, y: 0, width: rect.width, height: rect.height }
        : containedPixels(rect, visual.videoWidth, visual.videoHeight)
      layer.style.left = `${rect.left - parent.left + pixels.x}px`
      layer.style.top = `${rect.top - parent.top + pixels.y}px`
      layer.style.width = `${pixels.width}px`
      layer.style.height = `${pixels.height}px`
    }
    const resize = new ResizeObserver(measure)
    resize.observe(container)
    function attach() {
      const next = container!.querySelector<HTMLVideoElement>('.yarl__video_container video')
      if (next === visual) return
      if (visual) resize.unobserve(visual)
      visual = next
      if (visual) resize.observe(visual)
      setTarget(visual)
      bindVideo(visual)
      measure()
    }
    attach()
    container.addEventListener('loadedmetadata', measure, true)
    const changes = new MutationObserver(attach)
    changes.observe(container, { subtree: true, childList: true })
    return () => {
      changes.disconnect()
      container.removeEventListener('loadedmetadata', measure, true)
      resize.disconnect()
      bindVideo(null)
    }
  }, [bindVideo, cover])
  return (
    <div
      className="pointer-events-none absolute z-1 overflow-clip"
      ref={frame}
    >
      {target && children(target)}
    </div>
  )
}
