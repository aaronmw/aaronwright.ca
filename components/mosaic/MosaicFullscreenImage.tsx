'use client'

import { cn } from '@/lib/cn'
import { useLayoutEffect, useRef } from 'react'
import Lightbox, { useContainerRect, type SlideImage, type ZoomRef } from 'yet-another-react-lightbox'
import Inline from 'yet-another-react-lightbox/plugins/inline'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import { MosaicViewerButton } from './MosaicViewerButton'
import { MosaicZoomImage } from './MosaicZoomImage'
import type { ComparisonPair } from '../comparison/types'
import { containedPixels } from './ViewerAnnotations'
import styles from './MosaicViewer.module.css'

const plugins = [Inline, Zoom]

export function MosaicFullscreenImage({
  image,
  hoverImage,
  close,
}: {
  image: SlideImage
  hoverImage?: ComparisonPair['after']
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { setContainerRef, containerRect } = useContainerRect<HTMLDialogElement>()
  const zoomRef = useRef<ZoomRef>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    // A closed dialog has no size. Measure after opening, before the first paint.
    setContainerRef(element)
    return () => {
      setContainerRef(null)
      element.close()
    }
  }, [setContainerRef])

  const fit = containerRect?.width && containerRect.height && image.width && image.height
    ? containedPixels(containerRect, image.width, image.height)
    : undefined
  // Zoom limits panning to the slide's pixel dimensions. Include any enlargement
  // in those bounds while retaining the source resolution for smaller screens.
  const slide = fit && fit.width > (image.width ?? 0)
    ? { ...image, width: fit.width, height: fit.height }
    : image

  return (
    <dialog
      ref={dialog}
      className={cn(styles.imageDialog, 'fixed inset-0 m-0 size-full max-h-none max-w-none border-0 p-0')}
      data-fullscreen-image
      aria-label={image.alt || 'Fullscreen image'}
      onCancel={event => {
        event.preventDefault()
        close()
      }}
    >
      <Lightbox
        plugins={plugins}
        slides={[slide]}
        carousel={{ finite: true, preload: 0, padding: 0 }}
        controller={{ disableSwipeNavigation: true, closeOnEscape: false }}
        styles={{ container: { inset: 0, touchAction: 'none' } }}
        zoom={{
          ref: zoomRef,
          maxZoomPixelRatio: 2,
          pinchZoomV4: true,
          doubleClickDelay: 0,
          doubleTapDelay: 0,
        }}
        toolbar={{
          buttons: [<MosaicViewerButton key="close" action="close-image" onClick={close} />],
        }}
        render={{
          buttonZoom: () => null,
          buttonPrev: () => null,
          buttonNext: () => null,
          slide: ({ rect, zoom = 1 }) => (
            <MosaicZoomImage
              slide={slide}
              hoverImage={hoverImage}
              fittedSize={fit}
              rect={rect}
              offset={0}
              zoomRef={zoomRef}
              onClose={zoom > 1 ? close : undefined}
              zoomed={zoom > 1}
              disabled={false}
            />
          ),
        }}
      />
    </dialog>
  )
}
