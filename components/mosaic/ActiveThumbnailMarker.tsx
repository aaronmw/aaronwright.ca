'use client'

import { cn } from '@/lib/cn'
import { useContext, useLayoutEffect, useRef } from 'react'
import { LightboxStateContext } from 'yet-another-react-lightbox'
import type { MosaicMedia } from './types'
import styles from './SlideNavigationLayout.module.css'

type ThumbnailBox = { left: number; width: number }

export function thumbnailMarkerBox(
  boxes: ThumbnailBox[], active: number, swipeOffset: number, slideWidth: number,
) {
  const position = active - (slideWidth ? swipeOffset / slideWidth : 0)
  const bounded = Math.max(0, Math.min(boxes.length - 1, position))
  const start = boxes[Math.floor(bounded)]
  const end = boxes[Math.ceil(bounded)]
  const fraction = bounded - Math.floor(bounded)
  return {
    left: start.left + (end.left - start.left) * fraction,
    width: start.width + (end.width - start.width) * fraction,
  }
}

export function ActiveThumbnailMarker({ index, media }: { index: number; media: MosaicMedia[] }) {
  const ref = useRef<HTMLSpanElement>(null)
  const lastTarget = useRef<{ index: number; left: number } | null>(null)
  const lightbox = useContext(LightboxStateContext)
  const active = lightbox?.currentIndex ?? index
  const animation = lightbox?.animation

  useLayoutEffect(() => {
    const marker = ref.current!
    const rail = marker.parentElement!
    const buttons = Array.from(rail.querySelectorAll('button'))
    const viewer = rail.closest('.yarl__portal')?.querySelector<HTMLElement>('.yarl__container')
    let boxes: ThumbnailBox[] = []
    let slideWidth = 0
    let frame = 0

    function paint() {
      frame = 0
      const carousel = viewer?.querySelector<HTMLElement>('.yarl__carousel')
      const transform = carousel && getComputedStyle(carousel).transform
      // The same transform drives a held swipe, its snap-back, and slide navigation.
      const offset = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m41 : 0
      const box = thumbnailMarkerBox(boxes, active, offset, slideWidth)
      marker.style.transform = `translateX(${box.left}px)`
      marker.style.width = `${box.width}px`
      marker.hidden = false
      const animating = carousel?.getAnimations().some(motion => motion.pending || motion.playState === 'running')
      if (animating) schedulePaint()
    }

    function schedulePaint() {
      if (!frame) frame = requestAnimationFrame(paint)
    }

    function measure() {
      // Content coordinates stay fixed as the rail scrolls under the pointer.
      const origin = rail.getBoundingClientRect().left + rail.clientLeft - rail.scrollLeft
      boxes = buttons.map(button => {
        const { left, width } = button.getBoundingClientRect()
        return { left: left - origin, width }
      })
      slideWidth = viewer?.clientWidth ?? 0
      // Reuse the marker's measurements on selection and rotation. Scrolling
      // the rail by hand must not snap it back to the current slide.
      const box = boxes[active] ?? boxes[index]
      const left = box.left + (box.width - rail.clientWidth) / 2
      const previous = lastTarget.current
      if (previous?.index !== active || previous.left !== left) {
        rail.scrollTo({ left, behavior: previous && previous.index !== active ? 'auto' : 'instant' })
        lastTarget.current = { index: active, left }
      }
      schedulePaint()
    }

    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(rail)
    buttons.forEach(button => resize.observe(button))
    if (viewer) resize.observe(viewer)
    // YARL writes its live swipe offset on the controller between slide changes.
    const swipe = new MutationObserver(schedulePaint)
    if (viewer) swipe.observe(viewer, { attributes: true, attributeFilter: ['style'] })
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      swipe.disconnect()
    }
  }, [active, animation, index, media])

  return (
    <span
      ref={ref}
      className={cn(styles.thumbnailMarker, 'pointer-events-none absolute inset-y-0 left-0')}
      data-active-thumbnail-marker
      aria-hidden="true"
      hidden
    />
  )
}
