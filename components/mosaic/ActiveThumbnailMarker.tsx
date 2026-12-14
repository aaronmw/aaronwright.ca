'use client'

import { cn } from '@/lib/cn'
import { useContext, useLayoutEffect, useRef } from 'react'
import { LightboxStateContext } from 'yet-another-react-lightbox'
import type { MosaicMedia } from './types'
import styles from './MosaicViewer.module.css'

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
    let scrollTimer: number | undefined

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
      marker.toggleAttribute('data-moving', offset !== 0 || Boolean(animating))
      if (animating) schedulePaint()
    }

    function schedulePaint() {
      if (!frame) frame = requestAnimationFrame(paint)
    }

    function endScroll() {
      window.clearTimeout(scrollTimer)
      marker.removeAttribute('data-scrolling')
    }

    function onScroll() {
      marker.setAttribute('data-scrolling', '')
      if (!('onscrollend' in rail)) {
        window.clearTimeout(scrollTimer)
        scrollTimer = window.setTimeout(endScroll, 120)
      }
    }

    function measure() {
      // Content coordinates stay fixed as the rail scrolls under the pointer.
      const origin = rail.getBoundingClientRect().left + rail.clientLeft - rail.scrollLeft
      boxes = buttons.map(button => {
        const { left, width } = button.getBoundingClientRect()
        return { left: left - origin, width }
      })
      slideWidth = viewer?.clientWidth ?? 0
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
    rail.addEventListener('scroll', onScroll, { passive: true })
    rail.addEventListener('scrollend', endScroll)
    return () => {
      cancelAnimationFrame(frame)
      rail.removeEventListener('scroll', onScroll)
      rail.removeEventListener('scrollend', endScroll)
      endScroll()
      resize.disconnect()
      swipe.disconnect()
    }
  }, [active, animation, media])

  return (
    <span
      ref={ref}
      className={cn(styles.thumbnailMarker, 'pointer-events-none absolute left-0 box-content bg-portfolio-accent-decoration')}
      data-active-thumbnail-marker
      aria-hidden="true"
      hidden
    />
  )
}
