import { useLayoutEffect, useRef, type ComponentPropsWithoutRef, type RefObject } from 'react'
import { cn } from '@/lib/cn'
import styles from './ScrollViewport.module.css'

// Keep the fade shallow on short viewports, including the portrait details dock.
export function scrollFadeDepth(height: number) {
  return Math.min(50, height * 0.15)
}

function updateEdges(pane: HTMLElement) {
  const height = pane.clientHeight
  const limit = pane.scrollHeight - height
  const overflowing = height > 0 && limit > 0
  pane.toggleAttribute('data-overflow-top', overflowing && pane.scrollTop > 0)
  // Rounded dimensions can leave a full CSS pixel at the bottom.
  pane.toggleAttribute('data-overflow-bottom', overflowing && limit - pane.scrollTop > 1)
}

/** A newly positioned viewport must be ready before its first visible frame. */
export function syncScrollFades(pane: HTMLElement) {
  updateEdges(pane)
  for (const animation of pane.getAnimations()) {
    if (animation instanceof CSSTransition && animation.transitionProperty.startsWith('--scroll-mask-')) {
      animation.finish()
    }
  }
}

export function scrollMaskFrame(pane: HTMLElement): Keyframe {
  const style = getComputedStyle(pane)
  return {
    maskPosition: style.maskPosition,
    maskSize: style.maskSize,
    '--scroll-fade-depth': style.getPropertyValue('--scroll-fade-depth'),
    '--scroll-mask-top': style.getPropertyValue('--scroll-mask-top'),
    '--scroll-mask-bottom': style.getPropertyValue('--scroll-mask-bottom'),
  }
}

export function ScrollViewport({
  ref, className, ...props
}: ComponentPropsWithoutRef<'div'> & { ref?: RefObject<HTMLDivElement | null> }) {
  const localRef = useRef<HTMLDivElement>(null)
  const viewport = ref ?? localRef
  useLayoutEffect(() => {
    const pane = viewport.current
    if (!pane) return
    const onScroll = () => updateEdges(pane)
    const resize = () => {
      pane.style.setProperty('--scroll-fade-depth', `${scrollFadeDepth(pane.clientHeight)}px`)
      updateEdges(pane)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(pane)
    // Text can rewrap or an image can load without resizing the viewport.
    for (const child of Array.from(pane.children)) observer.observe(child)
    pane.addEventListener('scroll', onScroll, { passive: true })
    resize()
    return () => {
      observer.disconnect()
      pane.removeEventListener('scroll', onScroll)
    }
  }, [viewport])

  return (
    <div {...props} ref={viewport} className={cn(styles.viewport, 'min-h-0 min-w-0', className)} />
  )
}
