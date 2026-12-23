'use client'

import { cn } from '@/lib/cn'
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import styles from './ProjectDetailsDock.module.css'

type SheetPosition = 'collapsed' | 'preview' | 'full'
export type ProjectDetailsSheet = {
  position: SheetPosition
  setPosition: (position: SheetPosition, focusHandle?: boolean) => void
  handle: RefObject<HTMLButtonElement | null>
}

export type DetailsLayout = 'tree' | 'compact' | 'split'

// Only the single-column preview pins the controls around a clipped note.
export function showsReadingExcerpt(layout: DetailsLayout, sheet?: ProjectDetailsSheet) {
  return layout === 'compact' && !!sheet && sheet.position !== 'full'
}

// A short tug moves one stop. A longer pull can cross the preview in one gesture.
export function sheetAfterDrag(
  position: SheetPosition,
  travel: number,
  height: number,
  previewHeight: number,
): SheetPosition {
  if (Math.abs(travel) < 32) return position
  if (travel > 0) {
    if (position === 'collapsed' && height + travel <= previewHeight) return 'preview'
    return 'full'
  }
  if (position === 'full' && height + travel >= previewHeight) return 'preview'
  return 'collapsed'
}

// These queries change which controls are mounted and which pane owns scrolling.
export function useProjectDetailsLayout(enabled: boolean, initiallyFull = false) {
  const [layout, setLayout] = useState<DetailsLayout>('tree')
  const [mode, setMode] = useState<'sidebar' | SheetPosition>(initiallyFull ? 'full' : 'sidebar')
  const handle = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!enabled) return
    const portrait = matchMedia('(orientation: portrait)')
    const phone = matchMedia('(max-width: 42rem)')
    const short = matchMedia('(max-height: 30rem)')
    const queries = [portrait, phone, short]
    function update() {
      setLayout(portrait.matches
        ? (phone.matches ? 'compact' : 'split')
        : (phone.matches || short.matches ? 'compact' : 'tree'))
      setMode(current => {
        if (!portrait.matches) return 'sidebar'
        return current === 'sidebar' ? 'preview' : current
      })
    }
    update()
    queries.forEach(query => query.addEventListener('change', update))
    return () => queries.forEach(query => query.removeEventListener('change', update))
  }, [enabled])
  const sheet: ProjectDetailsSheet | undefined = !enabled || mode === 'sidebar' ? undefined : {
    position: mode,
    handle,
    setPosition(position, focusHandle = true) {
      setMode(position)
      if (focusHandle) handle.current?.focus({ preventScroll: true })
    },
  }
  return { layout, sheet }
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
    shell: HTMLElement
    height: number
    previewHeight: number
    axis?: 'horizontal' | 'vertical'
  } | null>(null)
  const skipClick = useRef(false)

  function clearDrag() {
    const active = drag.current
    if (!active) return
    active.shell.style.removeProperty('--sheet-drag-height')
    active.shell.removeAttribute('data-dragging')
    drag.current = null
  }
  useLayoutEffect(() => clearDrag, [sheet?.position])

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!sheet || !event.isPrimary || event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('a, input, textarea, [contenteditable], button') && target !== sheet.handle.current) return
    const dock = event.currentTarget.closest('aside')!
    const shell = dock.closest<HTMLElement>('[data-project-viewer-shell]')!
    // The content keeps its preview height even when clipped to just the handle.
    // Read the resolved CSS sizes once, before any pointer-move writes.
    drag.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY, shell,
      height: dock.getBoundingClientRect().height,
      previewHeight: parseFloat(getComputedStyle(event.currentTarget.parentElement!).minHeight),
    }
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
      active.shell.setAttribute('data-dragging', '')
      active.shell.style.setProperty('--sheet-drag-height', `${active.height - dy}px`)
    }
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (!sheet || drag.current?.id !== event.pointerId) return
    move(event)
    const { axis, y, height, previewHeight } = drag.current
    clearDrag()
    if (axis === 'vertical') {
      const next = sheetAfterDrag(sheet.position, y - event.clientY, height, previewHeight)
      if (next !== sheet.position) sheet.setPosition(next)
    }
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
          aria-label={sheet.position === 'full' ? 'Collapse project details' : 'Expand project details'}
          aria-expanded={sheet.position === 'full'}
          aria-controls={controls}
          aria-keyshortcuts="ArrowUp ArrowDown"
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            event.stopPropagation()
            if (event.key === 'ArrowUp') sheet.setPosition(sheet.position === 'collapsed' ? 'preview' : 'full')
            else sheet.setPosition(sheet.position === 'full' ? 'preview' : 'collapsed')
          }}
          onClick={event => {
            if (!event.detail || !skipClick.current) {
              sheet.setPosition(sheet.position === 'preview' ? 'full' : 'preview')
            }
          }}
        />
      )}
      {children}
    </div>
  )
}
