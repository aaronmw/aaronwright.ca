import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { ContainerRect, SlideImage } from 'yet-another-react-lightbox'
import { cn } from '@/lib/cn'
import { MosaicZoomImage } from './MosaicZoomImage'
import { ScrollViewport } from './ScrollViewport'
import styles from './MosaicViewer.module.css'

export function MosaicScrollingImage({
  image, rect, offset, open, disabled, onOpen, onClose, onReady, children,
}: {
  image: SlideImage
  rect: ContainerRect
  offset: number
  open: boolean
  disabled: boolean
  onOpen?: (slide: SlideImage, opener: HTMLButtonElement) => void
  onClose?: () => void
  onReady?: () => void
  children?: ReactNode
}) {
  const viewport = useRef<HTMLDivElement>(null)
  const current = offset === 0
  // YARL keeps neighbouring slides mounted. Reset before paint in either
  // direction, but leave the visible slice intact for the close animation.
  useLayoutEffect(() => {
    if (open && viewport.current) viewport.current.scrollTop = 0
  }, [current, open, image.src])

  return (
    <ScrollViewport
      ref={viewport}
      data-scrolling-image=""
      role="region"
      aria-label={image.alt}
      tabIndex={disabled ? -1 : 0}
      className={cn(
        styles.scrollingImage,
        'relative touch-pan-y overflow-x-hidden overflow-y-auto overscroll-y-contain scroll-auto',
      )}
      style={{ width: onClose ? '100%' : image.width }}
    >
      <MosaicZoomImage
        slide={image}
        rect={rect}
        offset={offset}
        scrolling
        zoomed={Boolean(onClose)}
        disabled={disabled}
        onOpen={onOpen}
        onClose={onClose}
        onReady={onReady}
      >
        {children}
      </MosaicZoomImage>
    </ScrollViewport>
  )
}
