'use client'

import { cn } from '@/lib/cn'
import {
  startTransition,
  useCallback,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import type { MosaicProject } from '../mosaic/types'
import { GalleryCardFace } from './GalleryCardFace'
import { MosaicProjectLabel } from '../mosaic/MosaicProjectLabel'
import { MosaicVisitedBadge } from '../mosaic/MosaicVisitedBadge'
import { preloadMosaicViewer } from '../mosaic/MosaicViewerLoader'
import styles from './Gallery.module.css'

export function GalleryCard({
  project,
  index,
  angle,
  emphasized,
  dimmed,
  flat,
  interactive,
  active,
  paused,
  visited,
  onHover,
  onFocus,
  onOpen,
  captionId,
  tabIndex,
  scrollAxis = 'horizontal',
  sizing = 'height',
  loadMedia = true,
}: {
  loadMedia?: boolean
  captionId?: string
  tabIndex?: number
  scrollAxis?: 'horizontal' | 'vertical'
  sizing?: 'height' | 'square'
  project: MosaicProject
  index: number
  angle: number
  emphasized: boolean
  dimmed: boolean
  flat: boolean
  interactive: boolean
  active: boolean
  paused: boolean
  visited: boolean
  onHover: (index: number | null) => void
  onFocus: (index: number | null) => void
  onOpen: (project: MosaicProject, trigger: HTMLButtonElement) => void
}) {
  const summaryId = useId()
  const visitedId = useId()
  const [readyId, setReadyId] = useState<string>()
  const slotRef = useRef<HTMLDivElement>(null)
  const media = project.media[0]
  const boundsRef = useRef<DOMRect | null>(null)
  const readyCallback = useCallback(() => {
    startTransition(() => setReadyId(media.id))
  }, [media.id])

  function settleSweep(
    button: HTMLButtonElement,
    otherInput: ':hover' | ':focus-visible',
  ) {
    if (
      !media.comparison ||
      button.matches(otherInput) ||
      button.hasAttribute('data-sweep-settling')
    )
      return
    const comparison = button.querySelector('[data-image-comparison]')
    if (!comparison) return
    // A quick re-entry finishes the return before the next leftward sweep.
    button.setAttribute('data-sweep-settling', '')
    const animations = comparison.getAnimations()
    function rearm() {
      for (const clock of animations) {
        if (clock instanceof CSSAnimation) clock.currentTime = 0
      }
      button.removeAttribute('data-sweep-settling')
    }
    const returning = animations.find(
      animation =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === '--redesign-hover-strength',
    )
    if (returning) void returning.finished.then(rearm, rearm)
    else rearm()
  }

  function leave() {
    onHover(null)
    boundsRef.current = null
    const slot = slotRef.current
    slot?.style.removeProperty('--pointer-x')
    slot?.style.removeProperty('--pointer-y')
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (
      !interactive ||
      flat ||
      event.pointerType === 'touch' ||
      !matchMedia('(hover: hover) and (pointer: fine)').matches
    )
      return
    onHover(index)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // The untransformed slot avoids feedback between pointer position and tilt.
    const slot = slotRef.current!
    const bounds = boundsRef.current ?? slot.getBoundingClientRect()
    boundsRef.current = bounds
    const x = Math.max(
      -1,
      Math.min(1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1),
    )
    const y = Math.max(
      -1,
      Math.min(1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1),
    )
    slot.style.setProperty('--pointer-x', String(x))
    slot.style.setProperty('--pointer-y', String(-y))
  }
  return (
    <div
      ref={slotRef}
      className={cn(styles.slot, 'relative flex-none', scrollAxis === 'horizontal' && 'snap-center')}
      data-gallery-slot={index}
      data-sizing={sizing}
      data-ready={readyId === media.id || undefined}
      data-emphasized={emphasized || undefined}
      data-dimmed={dimmed || undefined}
      data-flat={flat || undefined}
      data-interactive={interactive || undefined}
      style={
        {
          '--card-ratio': media.width / media.height,
          '--card-angle': `${angle}deg`,
        } as CSSProperties
      }
    >
      {!media.clip && (
        <div
          className={cn(styles.plane, styles.extrusion, 'pointer-events-none absolute inset-0 z-0 size-full')}
          aria-hidden="true"
        >
          <span className={`${styles.edge} ${styles.edgeLeft}`} />
          <span className={`${styles.edge} ${styles.edgeRight}`} />
          <span className={`${styles.edge} ${styles.edgeTop}`} />
          <span className={`${styles.edge} ${styles.edgeBottom}`} />
        </div>
      )}
      <div className={cn(styles.plane, 'relative z-1 size-full')} data-media-clip={media.clip?.kind}>
        <GalleryCardFace
          project={project}
          loadMedia={loadMedia}
          pending={readyId !== media.id}
          playback={{
            paused,
            active,
            onReady: readyCallback,
            onPosterReady: readyCallback,
          }}
          data-mosaic-project={project.slug}
          disabled={!interactive}
          tabIndex={tabIndex}
          data-scroll-axis={scrollAxis}
          data-emphasized={emphasized || undefined}
          data-flat={flat || undefined}
          aria-label={`View ${project.title.replace(/\u00ad/g, '')} media`}
          aria-haspopup="dialog"
          aria-describedby={`${captionId ?? summaryId}${visited ? ` ${visitedId}` : ''}`}
          onPointerEnter={event => {
            boundsRef.current = null
            move(event)
            preloadMosaicViewer()
          }}
          onPointerMove={move}
          onPointerLeave={event => {
            leave()
            settleSweep(event.currentTarget, ':focus-visible')
          }}
          onPointerCancel={leave}
          onFocus={event => {
            if (event.currentTarget.matches(':focus-visible, [data-mosaic-return-focus]')) {
              onFocus(index)
            }
            preloadMosaicViewer()
          }}
          onBlur={event => {
            onFocus(null)
            settleSweep(event.currentTarget, ':hover')
          }}
          onClick={event => onOpen(project, event.currentTarget)}
        >
          {!captionId ? (
            <MosaicProjectLabel
              project={project}
              summaryId={summaryId}
              revealed={emphasized}
            />
          ) : null}
        </GalleryCardFace>
        {visited ? (
          <span className={cn(styles.badge, 'pointer-events-none absolute')}>
            <MosaicVisitedBadge id={visitedId} />
          </span>
        ) : null}
      </div>
    </div>
  )
}
