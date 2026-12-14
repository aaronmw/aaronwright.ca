import { cn } from '@/lib/cn'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { AnnotationRect } from '../mosaic/annotations'
import { dragRegion, type Corner, type RegionGesture } from './annotationGeometry'
import styles from './AnnotationEditor.module.css'

const corners: Corner[] = ['nw', 'ne', 'sw', 'se']
const arrows: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -0.01, y: 0 },
  ArrowRight: { x: 0.01, y: 0 },
  ArrowUp: { x: 0, y: -0.01 },
  ArrowDown: { x: 0, y: 0.01 },
}
type Gesture = {
  pointer: number
  action: RegionGesture
  frame: DOMRect
  rect: AnnotationRect
  start: { x: number; y: number }
}
function point(event: PointerEvent, frame: DOMRect) {
  return {
    x: (event.clientX - frame.left) / frame.width,
    y: (event.clientY - frame.top) / frame.height,
  }
}

export function AnnotationEditorSurface({
  rect,
  drawing,
  change,
  finishDrawing,
  cancel,
}: {
  rect: AnnotationRect
  drawing: boolean
  change: (rect: AnnotationRect) => void
  finishDrawing: (placed?: boolean) => void
  cancel: () => void
}) {
  const surface = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [preview, setPreview] = useState<AnnotationRect | null>(null)
  const region = preview ?? rect

  useEffect(() => {
    if (drawing) surface.current?.focus({ preventScroll: true })
  }, [drawing])

  function stopGesture() {
    const drag = gesture.current
    gesture.current = null
    if (drag && surface.current?.hasPointerCapture(drag.pointer)) {
      surface.current.releasePointerCapture(drag.pointer)
    }
    setPreview(null)
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation()
    if (gesture.current || !event.isPrimary || event.button !== 0) return
    const frame = event.currentTarget.getBoundingClientRect()
    if (!frame.width || !frame.height) return
    const target = event.target as HTMLElement
    const corner = target.dataset.corner as Corner | undefined
    const action = drawing
      ? 'draw'
      : (corner ?? (target.closest('[data-annotation-region]') ? 'move' : 'draw'))
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = {
      pointer: event.pointerId,
      action,
      frame,
      rect,
      start: point(event, frame),
    }
  }
  function update(event: PointerEvent<HTMLDivElement>, finish: boolean) {
    event.stopPropagation()
    const drag = gesture.current
    if (!drag || drag.pointer !== event.pointerId) return
    const end = point(event, drag.frame)
    // A click on the canvas must not turn a note into a tiny accidental box.
    const tapped =
      drag.action === 'draw' &&
      (Math.abs(end.x - drag.start.x) * drag.frame.width < 2 ||
        Math.abs(end.y - drag.start.y) * drag.frame.height < 2)
    const next = tapped ? null : dragRegion(drag.rect, drag.action, drag.start, end)
    if (!finish) {
      setPreview(next)
      return
    }
    stopGesture()
    if (next) {
      change(next)
      if (drawing) finishDrawing(true)
    }
  }
  function interrupted(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation()
    if (event.pointerId === gesture.current?.pointer) stopGesture()
  }
  return (
    <div
      ref={surface}
      className={cn(styles.surface, 'pointer-events-auto absolute inset-0 z-1 cursor-crosshair touch-none select-none')}
      data-annotation-editor-surface=""
      data-drawing={drawing || undefined}
      tabIndex={0}
      role="group"
      aria-label="Annotation region"
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown Escape"
      onPointerDown={start}
      onPointerMove={event => update(event, false)}
      onPointerUp={event => update(event, true)}
      onPointerCancel={interrupted}
      onLostPointerCapture={interrupted}
      onClick={event => event.stopPropagation()}
      onDoubleClick={event => event.stopPropagation()}
      onWheel={event => event.stopPropagation()}
      onKeyDown={event => {
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          const dragging = Boolean(gesture.current)
          stopGesture()
          if (drawing) finishDrawing()
          else if (!dragging) cancel()
          return
        }
        if (drawing && event.key === 'Tab') {
          event.preventDefault()
          stopGesture()
          finishDrawing()
          return
        }
        const delta = arrows[event.key]
        if (!delta || gesture.current || event.altKey || event.ctrlKey || event.metaKey) return
        event.preventDefault()
        change(dragRegion(rect, event.shiftKey ? 'se' : 'move', { x: 0, y: 0 }, delta))
        if (drawing) finishDrawing()
      }}
    >
      <div
        className={cn(styles.region, 'absolute box-border cursor-move')}
        data-annotation-region=""
        aria-hidden="true"
        style={{
          left: `${region.x * 100}%`,
          top: `${region.y * 100}%`,
          width: `${region.width * 100}%`,
          height: `${region.height * 100}%`,
        }}
      >
        {corners.map(corner => (
          <span key={corner} data-corner={corner} className={cn(styles.handle, 'absolute')} />
        ))}
      </div>
    </div>
  )
}
