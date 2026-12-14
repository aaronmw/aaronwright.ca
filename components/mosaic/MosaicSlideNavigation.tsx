'use client'

import Image from 'next/image'
import { useEffect, useRef, type CSSProperties } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { ImageComparison } from '../comparison/ImageComparison'
import { ActiveThumbnailMarker } from './ActiveThumbnailMarker'
import { MosaicViewerButton } from './MosaicViewerButton'
import type { MosaicMedia } from './types'
import styles from './MosaicViewer.module.css'

function SlideThumbnail({
  media,
  index,
  active,
  disabled,
  select,
}: {
  media: MosaicMedia
  index: number
  active: boolean
  disabled: boolean
  select: () => void
}) {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!active || !button.current) return
    // Scroll this rail only: scrollIntoView can also move the viewer's carousel.
    const rail = button.current.parentElement!
    const left =
      button.current.offsetLeft -
      (rail.clientWidth - button.current.offsetWidth) / 2
    rail.scrollTo({
      left,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }, [active, index])
  return (
    <button
      ref={button}
      type="button"
      className={styles.thumbnail}
      disabled={disabled}
      aria-current={active ? 'true' : undefined}
      aria-label={`Slide ${index + 1}: ${media.alt}`}
      onClick={select}
    >
      <span
        className={styles.thumbnailMedia}
        style={{ '--thumbnail-ratio': media.width / media.height } as CSSProperties}
      >
        {media.comparison ? (
          <ImageComparison comparison={media.comparison} />
        ) : media.video && !media.poster ? null : (
          <Image
            src={media.video ? media.poster! : media.src}
            alt=""
            width={media.width}
            height={media.height}
            unoptimized
            draggable={false}
          />
        )}
      </span>
    </button>
  )
}

export function MosaicSlideNavigation({
  media,
  index,
  disabled,
  select,
}: {
  media: MosaicMedia[]
  index: number
  disabled: boolean
  select: (index: number) => void
}) {
  const rail = useRef<HTMLElement>(null)
  if (media.length < 2) return null
  function selectFromArrow(next: number) {
    // When the invoking arrow becomes disabled, keep focus on the selected slide.
    if (next === 0 || next === media.length - 1) {
      rail.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true })
    }
    select(next)
  }
  return (
    <div
      className={styles.slideNavigation}
      data-viewer-chrome
      {...stopNavigationEventsPropagation()}
      onKeyDown={event => {
        if (event.key === 'Escape') return
        event.stopPropagation()
        const next =
          event.key === 'ArrowLeft'
            ? index - 1
            : event.key === 'ArrowRight'
              ? index + 1
              : event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? media.length - 1
                  : null
        if (next !== null) {
          event.preventDefault()
          if (!disabled && next >= 0 && next < media.length) {
            select(next)
            rail.current
              ?.querySelectorAll('button')
              [next]?.focus({ preventScroll: true })
          }
        }
      }}
    >
      <div className={styles.bottomBar}>
        <div className={styles.previousSlide}>
          <MosaicViewerButton
            action="previous"
            disabled={disabled || index === 0}
            onClick={() => selectFromArrow(index - 1)}
          />
        </div>
        <nav ref={rail} className={styles.thumbnails} aria-label="Project slides">
          <ActiveThumbnailMarker index={index} media={media} />
          {media.map((slide, i) => (
            <SlideThumbnail
              key={slide.id}
              media={slide}
              index={i}
              active={i === index}
              disabled={disabled}
              select={() => select(i)}
            />
          ))}
        </nav>
        <div className={styles.nextSlide}>
          <MosaicViewerButton
            action="next"
            disabled={disabled || index === media.length - 1}
            onClick={() => selectFromArrow(index + 1)}
          />
        </div>
      </div>
    </div>
  )
}
