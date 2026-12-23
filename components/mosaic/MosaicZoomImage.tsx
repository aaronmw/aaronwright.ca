import { cn } from '@/lib/cn'
import { useState, type ReactNode, type RefObject } from 'react'
import {
  ImageSlide,
  useController,
  type ContainerRect,
  type SlideImage,
  type ZoomRef,
} from 'yet-another-react-lightbox'
import styles from './MosaicViewer.module.css'
import { AfterHover } from '../comparison/AfterHover'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import type { ComparisonPair } from '../comparison/types'

export function imageZoomLevel(maxZoom: number) {
  return Math.min(2, maxZoom)
}

export function MosaicZoomImage({
  slide,
  rect,
  fittedSize,
  scrolling = false,
  hoverImage,
  offset,
  zoomed,
  zoomRef,
  buttonRef,
  disabled,
  children,
  onOpen,
  onClose,
  onReady,
}: {
  slide: SlideImage
  rect: ContainerRect
  /** Fullscreen fills the available space even for a small source image. */
  fittedSize?: ContainerRect
  scrolling?: boolean
  hoverImage?: ComparisonPair['after']
  offset: number
  zoomed: boolean
  zoomRef?: RefObject<ZoomRef | null>
  buttonRef?: RefObject<HTMLButtonElement | null>
  disabled: boolean
  onOpen?: (slide: SlideImage, opener: HTMLButtonElement) => void
  onClose?: () => void
  onReady?: () => void
  children?: ReactNode
}) {
  const { containerRef } = useController()
  const [loadedSource, setLoadedSource] = useState<string>()
  const zoomLabel = zoomed ? 'Fit image to screen' : 'Zoom in'
  return (
    <div
      className={cn(styles.zoomImage, 'relative grid place-items-center', scrolling && 'grid-cols-1')}
      data-zoom-image
    >
      <ImageSlide
        render={{ iconLoading: () => <MediaPlaceholder /> }}
        slide={slide}
        rect={rect}
        offset={offset}
        onLoad={() => {
          setLoadedSource(slide.src)
          onReady?.()
        }}
        onError={onReady}
        imageProps={scrolling ? { width: slide.width, height: slide.height } : undefined}
        style={scrolling ? {
          width: '100%',
          maxWidth: '100%',
          height: 'auto',
          maxHeight: 'none',
        } : fittedSize ? {
          width: fittedSize.width,
          height: fittedSize.height,
          objectFit: 'contain',
        } : {
          maxWidth: `min(${slide.width ?? rect.width}px, calc(${rect.width}px - 2 * var(--viewer-media-gutter, 0px)))`,
          maxHeight: `min(${slide.height ?? rect.height}px, calc(${rect.height}px - var(--viewer-artwork-top, 0px)))`,
        }}
      />
      {(onOpen || onClose || zoomRef) && (
        <button
          ref={buttonRef}
          type="button"
          className={cn(styles.zoomButton, 'absolute inset-0 size-full cursor-zoom-in border-0 bg-transparent p-0')}
          aria-label={onClose ? 'Return to project' : onOpen ? 'Open image fullscreen' : zoomLabel}
          data-zoomed={zoomed || undefined}
          disabled={disabled}
          onClick={onClose ?? (event => {
            if (onOpen) {
              event.currentTarget.focus({ preventScroll: true })
              onOpen(slide, event.currentTarget)
              return
            }
            const zoom = zoomRef?.current
            const stage = containerRef.current
            if (!zoom || zoom.disabled || !stage) return
            const bounds = stage.getBoundingClientRect()
            zoom.changeZoom(
              zoom.zoom > 1 ? 1 : imageZoomLevel(zoom.maxZoom),
              false,
              event.detail ? event.clientX - bounds.left - bounds.width / 2 : 0,
              event.detail ? event.clientY - bounds.top - bounds.height / 2 : 0,
            )
          })}
        >
          {loadedSource === slide.src && hoverImage?.hover && (
            <AfterHover hover={hoverImage.hover} width={hoverImage.width} height={hoverImage.height} />
          )}
        </button>
      )}
      {loadedSource === slide.src && children}
    </div>
  )
}
