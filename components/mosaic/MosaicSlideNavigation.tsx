'use client'

import { useRef, useState, type CSSProperties } from 'react'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import { PreviewImage } from './PreviewImage'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { ImageComparison } from '../comparison/ImageComparison'
import { adjacentReadingStop } from '../one-pager/detailReadingOrder'
import type { ProjectReading } from '../one-pager/useProjectReading'
import { ActiveThumbnailMarker } from './ActiveThumbnailMarker'
import { MosaicViewerButton } from './MosaicViewerButton'
import { projectSlideTitle } from './projectSlides'
import { SlideNavigationLayout, SlideThumbnail, thumbnailRatio } from './SlideNavigationLayout'
import type { MosaicMedia } from './types'

function ThumbnailArtwork({ media }: { media: MosaicMedia }) {
  const [ready, setReady] = useState(false)
  // Size for the strip's tallest preview. The browser accounts for screen density.
  const sizes = `${Math.ceil(70 * thumbnailRatio(media))}px`
  if (media.comparison) return <ImageComparison comparison={media.comparison} sizes={sizes} />
  const src = media.video ? media.poster : media.src
  return (
    <>
      <PreviewImage src={src} sizes={sizes} className="size-full object-contain" onReady={() => setReady(true)} />
      {!ready && <MediaPlaceholder />}
    </>
  )
}

export function MosaicSlideNavigation({
  style,
  media,
  index,
  disabled,
  zoomed,
  reading,
  onThumbnail,
  select,
}: {
  style?: CSSProperties
  media: MosaicMedia[]
  index: number
  disabled: boolean
  zoomed?: boolean
  reading?: Pick<ProjectReading, 'stops' | 'position' | 'navigate'>
  onThumbnail?: () => void
  select: (index: number) => void
}) {
  const rail = useRef<HTMLElement>(null)
  if (media.length < 2) return null
  const count = reading?.stops.length ?? media.length
  function focusThumbnail(i: number) {
    rail.current?.querySelectorAll('button')[i]?.focus({ preventScroll: true })
  }
  function direction(delta: -1 | 1) {
    const destination =
      reading && adjacentReadingStop(reading.stops, reading.position, delta)
    const position = destination?.position ?? index + delta
    const unavailable = disabled || (reading ? !destination : !media[position])
    const stop = destination?.stop
    const title =
      stop?.slideIndex === index
        ? (stop.note?.title ??
          projectSlideTitle(
            media[index],
            stop.scope === 'slide' ? undefined : stop.scope,
          ))
        : undefined
    const forward = delta === 1
    function step() {
      if (unavailable) return
      // The invoking arrow disappears on arrival at the first or last stop.
      if (position === 0 || position === count - 1)
        focusThumbnail(stop?.slideIndex ?? position)
      if (reading && destination) reading.navigate(destination, false)
      else select(position)
    }
    const button = (
      <MosaicViewerButton
        action={forward ? 'next' : 'previous'}
        disabled={unavailable}
        aria-label={
          title ? `${forward ? 'Next' : 'Previous'}, ${title}` : undefined
        }
        onClick={step}
      />
    )
    return { button, step }
  }
  const previous = direction(-1)
  const next = direction(1)
  return (
    <SlideNavigationLayout
      style={style}
      railRef={rail}
      inert={zoomed}
      data-viewer-chrome
      previous={previous.button}
      next={next.button}
      {...stopNavigationEventsPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Escape') return
        event.stopPropagation()
        // Arrow keys on a thumbnail move between thumbnails. On a reading
        // control they follow the same stops as activating that control.
        if (
          !rail.current?.contains(event.target as Node) &&
          (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
        ) {
          event.preventDefault()
          return (event.key === 'ArrowLeft' ? previous : next).step()
        }
        const target =
          event.key === 'ArrowLeft'
            ? index - 1
            : event.key === 'ArrowRight'
              ? index + 1
              : event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? media.length - 1
                  : null
        if (target !== null) {
          event.preventDefault()
          if (!disabled && target >= 0 && target < media.length) {
            select(target)
            focusThumbnail(target)
          }
        }
      }}
    >
      {!zoomed && <ActiveThumbnailMarker index={index} media={media} />}
      {media.map((slide, i) => (
        <SlideThumbnail
          key={slide.id}
          media={slide}
          disabled={disabled}
          aria-current={i === index || undefined}
          aria-label={`Slide ${i + 1}: ${slide.alt}`}
          onClick={() => {
            onThumbnail?.()
            select(i)
          }}
        >
          <ThumbnailArtwork media={slide} />
        </SlideThumbnail>
      ))}
    </SlideNavigationLayout>
  )
}
