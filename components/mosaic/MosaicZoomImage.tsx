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
import type { ComparisonPair } from '../comparison/types'

export function imageZoomLevel(maxZoom: number) {
  return Math.min(2, maxZoom)
}

export function MosaicZoomImage({
  slide,
  rect,
  fittedSize,
  hoverImage,
  offset,
  zoomed,
  zoomRef,
  disabled,
  children,
  onOpen,
  onClose,
}: {
  slide: SlideImage
  rect: ContainerRect
  /** Fullscreen fills the available space even for a small source image. */
  fittedSize?: ContainerRect
  hoverImage?: ComparisonPair['after']
  offset: number
  zoomed: boolean
  zoomRef?: RefObject<ZoomRef | null>
  disabled: boolean
  onOpen?: (slide: SlideImage) => void
  onClose?: () => void
  children?: ReactNode
}) {
  const { containerRef } = useController()
  const [loadedSource, setLoadedSource] = useState<string>()
  const zoomLabel = zoomed ? 'Fit image to screen' : 'Zoom in'
  return (
    <div className={cn(styles.zoomImage, 'relative grid place-items-center')} data-zoom-image>
      <ImageSlide
        slide={slide}
        rect={rect}
        offset={offset}
        onLoad={() => setLoadedSource(slide.src)}
        style={fittedSize ? {
          width: fittedSize.width,
          height: fittedSize.height,
          objectFit: 'contain',
        } : {
          maxWidth: `min(${slide.width ?? rect.width}px, calc(${rect.width}px - 2 * var(--viewer-media-gutter, 0px)))`,
          maxHeight: Math.min(rect.height, slide.height ?? rect.height),
        }}
      />
      <button
        type="button"
        className={cn(styles.zoomButton, 'absolute inset-0 size-full cursor-zoom-in border-0 bg-transparent p-0')}
        aria-label={onClose ? 'Return to project' : onOpen ? 'Open image fullscreen' : zoomLabel}
        data-zoomed={zoomed || undefined}
        disabled={disabled}
        onClick={onClose ?? (event => {
          if (onOpen) {
            event.currentTarget.focus({ preventScroll: true })
            onOpen(slide)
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
      {loadedSource === slide.src && children}
    </div>
  )
}
