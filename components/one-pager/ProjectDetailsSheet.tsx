'use client'

import { cn } from '@/lib/cn'
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import styles from './ProjectDetailsDock.module.css'

export type ProjectDetailsSheet = {
  full: boolean
  setFull: (full: boolean) => void
  handle: RefObject<HTMLButtonElement | null>
}

export function useProjectDetailsSheet(enabled: boolean): ProjectDetailsSheet | undefined {
  const [mode, setMode] = useState<'sidebar' | 'preview' | 'full'>('sidebar')
  const handle = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!enabled) return
    const orientation = matchMedia('(orientation: portrait)')
    const update = () => setMode(orientation.matches ? 'preview' : 'sidebar')
    update()
    orientation.addEventListener('change', update)
    return () => orientation.removeEventListener('change', update)
  }, [enabled])
  if (!enabled || mode === 'sidebar') return
  return {
    full: mode === 'full',
    handle,
    setFull(full) {
      setMode(full ? 'full' : 'preview')
      handle.current?.focus({ preventScroll: true })
    },
  }
}

export function ProjectDetailsSheetHeader({ sheet, controls, children }: {
  sheet?: ProjectDetailsSheet
  controls?: string
  children: ReactNode
}) {
  const drag = useRef<{
    id: number
    x: number
    y: number
    dock: HTMLElement
    axis?: 'horizontal' | 'vertical'
  } | null>(null)
  const skipClick = useRef(false)

  function clearDrag() {
    const active = drag.current
    if (!active) return
    active.dock.style.removeProperty('--sheet-pull')
    active.dock.removeAttribute('data-dragging')
    drag.current = null
  }
  useLayoutEffect(() => clearDrag, [sheet?.full])

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!sheet || !event.isPrimary || event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('a, input, textarea, [contenteditable], button') && target !== sheet.handle.current) return
    const dock = event.currentTarget.closest('aside')!
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dock }
    skipClick.current = false
    // Capture on the original target so a stationary tap still activates the button.
    target.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    const dy = event.clientY - active.y
    if (!active.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 6) {
      active.axis = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'horizontal'
      skipClick.current = true
    }
    if (active.axis === 'vertical') {
      active.dock.setAttribute('data-dragging', '')
      active.dock.style.setProperty('--sheet-pull', `${-dy}px`)
    }
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (!sheet || drag.current?.id !== event.pointerId) return
    move(event)
    const { axis, y } = drag.current
    const travel = (event.clientY - y) * (sheet.full ? 1 : -1)
    clearDrag()
    if (axis === 'vertical' && travel >= 32) sheet.setFull(!sheet.full)
  }

  function cancel(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    skipClick.current = true
    clearDrag()
  }

  return (
    <div
      className={cn(styles.titleBar, 'grid grid-cols-1')}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      {sheet && (
        <button
          type="button"
          className={styles.sheetHandle}
          ref={sheet.handle}
          aria-label={sheet.full ? 'Collapse project details' : 'Expand project details'}
          aria-expanded={sheet.full}
          aria-controls={controls}
          onClick={event => {
            if (!event.detail || !skipClick.current) sheet.setFull(!sheet.full)
          }}
        />
      )}
      {children}
    </div>
  )
}
