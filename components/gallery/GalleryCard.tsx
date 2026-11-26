'use client'

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import type { MosaicProject } from '../mosaic/types'
import { MosaicCoverMedia } from '../mosaic/MosaicCoverMedia'
import { MosaicProjectLabel } from '../mosaic/MosaicProjectLabel'
import { MosaicVisitedBadge } from '../mosaic/MosaicVisitedBadge'
import { mosaicCompositionProperties } from '../mosaic/composition'
import { mediaMask } from '../mosaic/mediaClip'
import { preloadMosaicViewer } from '../mosaic/MosaicViewerLoader'
import mosaic from '../mosaic/Mosaic.module.css'
import treatment from '../mosaic/mediaTreatment.module.css'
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
  scrollAxis = 'horizontal',
  sizing = 'height',
}: {
  captionId?: string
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
  const [ready, setReady] = useState(false)
  const planeRef = useRef<HTMLDivElement>(null)
  const media = project.media[0]
  const boundsRef = useRef<DOMRect | null>(null)
  const readyCallback = () => setReady(true)

  function leave() {
    onHover(null)
    boundsRef.current = null
    const plane = planeRef.current
    plane?.style.removeProperty('--pointer-x')
    plane?.style.removeProperty('--pointer-y')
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
    const bounds =
      boundsRef.current ??
      event.currentTarget
        .closest('[data-gallery-slot]')!
        .getBoundingClientRect()
    boundsRef.current = bounds
    const x = Math.max(
      -1,
      Math.min(1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1),
    )
    const y = Math.max(
      -1,
      Math.min(1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1),
    )
    planeRef.current?.style.setProperty('--pointer-x', String(x))
    planeRef.current?.style.setProperty('--pointer-y', String(-y))
  }
  return (
    <div
      className={styles.slot}
      data-gallery-slot={index}
      data-sizing={sizing}
      data-ready={ready || undefined}
      style={
        {
          '--card-ratio': media.width / media.height,
          '--card-angle': `${angle}deg`,
        } as CSSProperties
      }
    >
      <div
        ref={planeRef}
        className={styles.plane}
        data-emphasized={emphasized || undefined}
        data-dimmed={dimmed || undefined}
        data-flat={flat || undefined}
        data-interactive={interactive || undefined}
      >
        {/* Straight extrusion faces do not follow a shaped media outline. */}
        {!media.clip ? (
          <>
            <span
              className={`${styles.edge} ${styles.edgeLeft}`}
              aria-hidden="true"
            />
            <span
              className={`${styles.edge} ${styles.edgeRight}`}
              aria-hidden="true"
            />
            <span
              className={`${styles.edge} ${styles.edgeTop}`}
              aria-hidden="true"
            />
            <span
              className={`${styles.edge} ${styles.edgeBottom}`}
              aria-hidden="true"
            />
          </>
        ) : null}
        <button
          type="button"
          className={`${mosaic.tile} ${styles.face} ${media.clip ? treatment.masked : ''}`}
          data-mosaic-project={project.slug}
          data-scroll-axis={scrollAxis}
          data-emphasized={emphasized || undefined}
          data-flat={flat || undefined}
          style={
            {
              '--mosaic-ratio': media.width / media.height,
              ...mosaicCompositionProperties(project.composition),
              ...(media.clip
                ? { '--mosaic-media-mask': mediaMask(media.clip) }
                : {}),
            } as CSSProperties
          }
          aria-label={`View ${project.title.replace(/\u00ad/g, '')} media`}
          aria-haspopup="dialog"
          aria-describedby={`${captionId ?? summaryId}${visited ? ` ${visitedId}` : ''}`}
          onPointerEnter={event => {
            boundsRef.current = null
            move(event)
            preloadMosaicViewer()
          }}
          onPointerMove={move}
          onPointerLeave={leave}
          onPointerCancel={leave}
          onFocus={event => {
            if (event.currentTarget.matches(':focus-visible')) onFocus(index)
            preloadMosaicViewer()
          }}
          onBlur={() => onFocus(null)}
          onClick={event => onOpen(project, event.currentTarget)}
        >
          <span
            className={mosaic.media}
            data-mosaic-media
          >
            <MosaicCoverMedia
              media={media}
              paused={paused}
              active={active}
              onReady={readyCallback}
              onPosterReady={readyCallback}
            />
          </span>
          {!captionId ? (
            <MosaicProjectLabel
              project={project}
              summaryId={summaryId}
              revealed={emphasized}
            />
          ) : null}
        </button>
        {visited ? (
          <span className={styles.badge}>
            <MosaicVisitedBadge id={visitedId} />
          </span>
        ) : null}
      </div>
    </div>
  )
}
