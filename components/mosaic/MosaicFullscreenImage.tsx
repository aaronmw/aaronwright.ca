'use client'

import { cn } from '@/lib/cn'
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import Lightbox, { useContainerRect, type SlideImage, type ZoomRef } from 'yet-another-react-lightbox'
import Inline from 'yet-another-react-lightbox/plugins/inline'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import { MosaicViewerButton } from './MosaicViewerButton'
import { MosaicScrollingImage } from './MosaicScrollingImage'
import { MosaicZoomImage } from './MosaicZoomImage'
import { scrollMaskFrame, syncScrollFades } from './ScrollViewport'
import { viewerEasing } from './motion'
import { useMotionMs } from '../portfolio/presentation/PortfolioMotion'
import type { ComparisonPair } from '../comparison/types'
import { containedPixels } from './ViewerAnnotations'
import styles from './MosaicViewer.module.css'

const plugins = [Inline, Zoom]
const scrollingPlugins = [Inline]

/** Match the top line of the screenshot at either scale. Keep the end pinned. */
function matchReadingPosition(from: HTMLElement, to: HTMLElement) {
  const limit = from.scrollHeight - from.clientHeight
  to.scrollTop = limit > 0 && limit - from.scrollTop <= 1
    ? to.scrollHeight
    : from.scrollTop * to.scrollHeight / from.scrollHeight
  syncScrollFades(to)
}

function animateFullscreen(
  opener: HTMLButtonElement,
  dialog: HTMLDialogElement,
  background: HTMLElement,
  duration: number,
  fade: number,
  closing: boolean,
  animations: Animation[],
) {
  const frame = dialog.querySelector<HTMLElement>('[data-zoom-image]')
  if (!frame) return
  const source = opener.closest<HTMLElement>('[data-scrolling-image]')
  const viewport = dialog.querySelector<HTMLElement>('[data-scrolling-image]')
  // A fast dismissal can interrupt both the entrance and the lightbox's zoom.
  // Sample the visible frame before clearing our previous keyframes.
  const fullTransform = closing ? getComputedStyle(frame).transform : 'none'
  const opacity = closing ? getComputedStyle(background).opacity : '1'
  const currentMask = closing && viewport ? scrollMaskFrame(viewport) : undefined
  for (const animation of animations.splice(0)) animation.cancel()
  if (source && viewport) {
    if (closing) {
      matchReadingPosition(viewport, source)
    } else {
      matchReadingPosition(source, viewport)
      viewport.focus({ preventScroll: true })
    }
  }
  if (!duration) return

  if (closing) {
    const wrapper = frame.closest('.yarl__slide_wrapper')
    wrapper?.getAnimations().forEach(animation => animation.pause())
  }
  const slide = opener.getBoundingClientRect()
  const full = frame.getBoundingClientRect()
  if (!slide.width || !full.width) return
  // The lightbox pans and scales the parent. Convert the viewport displacement
  // to the inner frame's coordinates, keeping that parent transform intact.
  const zoom = full.width / parseFloat(getComputedStyle(frame).width)
  const x = (slide.left - full.left) / zoom
  const y = (slide.top - full.top) / zoom
  const transform = `translate(${x}px, ${y}px) scale(${slide.width / full.width})`
  function play(element: Element, compact: Keyframe, expanded: Keyframe, backdrop = false) {
    const animation = element.animate(closing ? [expanded, compact] : [compact, expanded], {
      duration: backdrop ? Math.min(fade, duration) : duration,
      easing: backdrop ? 'ease-out' : viewerEasing,
      fill: closing ? 'forwards' : 'none',
    })
    animations.push(animation)
    return animation
  }
  const travel = play(
    frame,
    { transformOrigin: 'top left', transform },
    { transformOrigin: 'top left', transform: fullTransform },
  )
  // Fade the background independently, keeping the close button in place
  // and the original image hidden until the two frames line up.
  play(background, { opacity: 0 }, { opacity }, true)
  const original = opener.closest('[data-comparison-surface]') ??
    opener.closest('[data-zoom-image]')?.querySelector('img')
  if (original) play(original, { opacity: 0 }, { opacity: 0 })
  if (source && viewport) {
    // The gradient is also the crop. Moving both edges with the image keeps
    // the fades visible even when the opening is interrupted.
    const crop = source.getBoundingClientRect()
    const bounds = viewport.getBoundingClientRect()
    play(viewport, {
      ...scrollMaskFrame(source),
      maskPosition: `${crop.left - bounds.left}px ${crop.top - bounds.top}px`,
      maskSize: `${crop.width}px ${crop.height}px`,
    }, currentMask ?? scrollMaskFrame(viewport))
  }
  return travel
}

export function MosaicFullscreenImage({
  image,
  opener,
  scrolling,
  reducedMotion,
  hoverImage,
  close,
}: {
  image: SlideImage
  opener: HTMLButtonElement
  scrolling: boolean
  reducedMotion: boolean
  hoverImage?: ComparisonPair['after']
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const background = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [closing, setClosing] = useState(false)
  const animations = useRef<Animation[]>([])
  const travel = useMotionMs('viewerTransform')
  const fade = useMotionMs('viewerChrome')
  const zoomDuration = useMotionMs('viewerZoom')
  const { setContainerRef, containerRect } = useContainerRect<HTMLDialogElement>()
  const zoomRef = useRef<ZoomRef>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    const active = animations.current
    element.showModal()
    // A closed dialog has no size. Measure after opening, before the first paint.
    setContainerRef(element)
    return () => {
      for (const animation of active.splice(0)) animation.cancel()
      setContainerRef(null)
      element.close()
    }
  }, [setContainerRef])

  const transition = useEffectEvent(() => {
    const movement = animateFullscreen(
      opener, dialog.current!, background.current!, reducedMotion ? 0 : travel, fade,
      closing, animations.current,
    )
    if (closing) {
      // Keep the modal and its focus boundary until the slide owns the pixels again.
      if (movement) movement.onfinish = close
      else close()
    }
  })
  useLayoutEffect(() => {
    if (ready) transition()
  }, [ready, closing])

  function dismiss() {
    if (ready) setClosing(true)
    else close()
  }

  const fit = !scrolling && containerRect?.width && containerRect.height && image.width && image.height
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
      data-ready={ready || undefined}
      aria-label={image.alt || 'Fullscreen image'}
      onKeyDownCapture={closing ? event => {
        event.preventDefault()
        event.stopPropagation()
      } : undefined}
      onCancel={event => {
        event.preventDefault()
        dismiss()
      }}
    >
      <div ref={background} className={cn(styles.imageBackdrop, 'absolute inset-0')} aria-hidden="true" />
      <Lightbox
        plugins={scrolling ? scrollingPlugins : plugins}
        className={closing ? 'pointer-events-none' : undefined}
        slides={[slide]}
        carousel={{ finite: true, preload: 0, padding: 0 }}
        controller={{ disableSwipeNavigation: true, closeOnEscape: false }}
        styles={{ container: { inset: 0, touchAction: scrolling ? 'pan-y' : 'none' } }}
        animation={{ zoom: reducedMotion ? 0 : zoomDuration }}
        zoom={{
          ref: zoomRef,
          maxZoomPixelRatio: 2,
          pinchZoomV4: true,
          doubleClickDelay: 0,
          doubleTapDelay: 0,
        }}
        toolbar={{
          buttons: [<MosaicViewerButton key="close" action="close-image" onClick={dismiss} />],
        }}
        render={{
          buttonZoom: () => null,
          buttonPrev: () => null,
          buttonNext: () => null,
          slide: ({ rect, zoom = 1 }) => scrolling ? (
            <MosaicScrollingImage
              image={image}
              rect={rect}
              offset={0}
              open
              disabled={false}
              onClose={dismiss}
              onReady={() => setReady(true)}
            />
          ) : (
            <MosaicZoomImage
              slide={slide}
              hoverImage={hoverImage}
              fittedSize={fit}
              rect={rect}
              offset={0}
              zoomRef={zoomRef}
              onClose={zoom > 1 ? dismiss : undefined}
              onReady={() => setReady(true)}
              zoomed={zoom > 1}
              disabled={false}
            />
          ),
        }}
      />
    </dialog>
  )
}
