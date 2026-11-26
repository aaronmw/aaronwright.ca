'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  createGalleryCarousel,
  type GalleryView,
} from './createGalleryCarousel'

export function useGalleryCarousel(
  count: number,
  locked: boolean,
  geometry: string,
  onDragStart: () => void,
) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<ReturnType<typeof createGalleryCarousel> | null>(
    null,
  )
  const lockedRef = useRef(locked)
  const [view, setView] = useState<GalleryView>({
    center: 0,
    visible: [],
    dragging: false,
  })
  useLayoutEffect(() => {
    lockedRef.current = locked
  }, [locked])

  const goTo = useCallback((index: number, instant = false) => {
    controllerRef.current?.goTo(index, instant)
  }, [])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const controller = createGalleryCarousel(viewport, {
      count,
      locked: () => lockedRef.current,
      onDragStart,
      onChange: next =>
        setView(previous =>
          previous.center === next.center &&
          previous.dragging === next.dragging &&
          previous.visible.join() === next.visible.join()
            ? previous
            : next,
        ),
    })
    controllerRef.current = controller
    return () => {
      controllerRef.current = null
      controller.destroy()
    }
  }, [count, onDragStart])

  // Resize observation follows tuning in flight; settle on the same project.
  useEffect(() => {
    const timer = setTimeout(() => controllerRef.current?.refresh(), 420)
    return () => clearTimeout(timer)
  }, [geometry])
  return { viewportRef, ...view, goTo }
}
