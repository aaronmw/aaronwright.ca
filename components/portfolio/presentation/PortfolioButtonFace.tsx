'use client'
import { cn } from '@/lib/cn'
import { useCallback, type ReactNode } from 'react'
import type { ButtonFace, ButtonIcon } from '@aaronmw/dev-panel/element-tuning'
import { PortfolioIcon } from './PortfolioIcon'
import { portfolioGlyph, type PortfolioIconName } from './actionFaces'
import styles from './PortfolioButtonFace.module.css'

// WebKit can set :focus-visible when returning from a touch-opened dialog.
// Preserve the focus ring without treating this as a new request for a hint.
const returningFocus = new WeakSet<HTMLElement>()
export function restoreButtonFocus(button: HTMLElement | null) {
  if (!button) return
  returningFocus.add(button)
  try {
    button.focus({ preventScroll: true })
  } finally {
    returningFocus.delete(button)
  }
}

/** The tooltip participates in the top layer so scrolling drawers cannot clip it. */
function FaceTooltip({ label }: { label: string }) {
  const bind = useCallback((tip: HTMLSpanElement | null) => {
    const action = tip?.closest<HTMLElement>('button, a')
    if (!tip || !action) return
    const controller = new AbortController()
    const options = { signal: controller.signal }
    let frame = 0
    function show() {
      frame = 0
      if (!tip || !action || !tip.isConnected || !action.matches(':hover, :focus-visible')) return
      if (action instanceof HTMLButtonElement && action.popoverTargetElement?.matches(':popover-open')) return
      if (!tip.matches(':popover-open')) tip.showPopover()
      const box = action.getBoundingClientRect()
      const size = tip.getBoundingClientRect()
      tip.style.left =
        Math.max(4, Math.min(innerWidth - size.width - 4, box.left + (box.width - size.width) / 2)) +
        'px'
      tip.style.top =
        (box.bottom + size.height + 6 <= innerHeight
          ? box.bottom + 4
          : Math.max(4, box.top - size.height - 4)) + 'px'
    }
    // A picker can restore focus inside its native popover operation. Let that
    // finish before opening a tooltip, and cancel if focus has already moved.
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(show)
    }
    function hide() {
      cancelAnimationFrame(frame)
      frame = 0
      if (tip?.matches(':popover-open')) tip.hidePopover()
    }
    // Closing a popover can fire pointerenter on the control underneath a
    // stationary cursor. Wait for actual pointer movement before showing it.
    action.addEventListener('pointermove', event => {
      if (frame || event.pointerType === 'touch' || tip.matches(':popover-open')) return
      if (matchMedia('(any-hover: hover)').matches) schedule()
    }, options)
    action.addEventListener('focus', event => {
      if (returningFocus.has(action) || !action.matches(':focus-visible')) return
      if (action instanceof HTMLButtonElement && event.relatedTarget instanceof Node &&
          action.popoverTargetElement?.contains(event.relatedTarget)) return
      schedule()
    }, options)
    action.addEventListener(
      'pointerleave',
      () => {
        if (!action.matches(':focus-visible')) hide()
      },
      options,
    )
    action.addEventListener('blur', hide, options)
    action.addEventListener('pointerdown', hide, options)
    action.addEventListener(
      'keydown',
      event => {
        if (event.key === 'Escape') hide()
      },
      options,
    )
    window.addEventListener('scroll', hide, { ...options, capture: true })
    window.addEventListener('resize', hide, options)
    return () => {
      controller.abort()
      cancelAnimationFrame(frame)
    }
  }, [])
  return (
    <span
      ref={bind}
      className={cn(styles.tooltip, 'pointer-events-none fixed m-0 border-0')}
      popover="manual"
      role="tooltip"
    >
      {label}
    </span>
  )
}

export function PortfolioButtonFace({
  face,
  label,
  children,
  leftName,
  rightName,
  iconSize,
  chevronClass,
  labelClass,
  labelEditor,
}: {
  face: ButtonFace
  label: string
  children?: ReactNode
  leftName?: PortfolioIconName
  rightName?: PortfolioIconName
  iconSize?: 'label' | 'control'
  chevronClass?: string
  labelClass?: string
  labelEditor?: ReactNode
}) {
  function slot(side: 'left' | 'right', icon: ButtonIcon, name?: PortfolioIconName) {
    const authored = name && portfolioGlyph(name)
    const matches =
      authored &&
      authored.name === icon.name &&
      authored.family === icon.family &&
      authored.weight === icon.weight
    return (
      <span
        className="grid size-face flex-none grid-cols-1 place-items-center"
        data-face-slot={side}
      >
        <PortfolioIcon
          glyph={icon}
          name={matches ? name : undefined}
          size={iconSize}
          className={icon.name === 'caret-right' ? chevronClass : undefined}
        />
      </span>
    )
  }
  return (
    <>
      {face.left && slot('left', face.left, leftName)}
      {face.showLabel && (
        <span
          className={cn(styles.label, 'min-w-0 text-start text-nowrap', labelClass)}
          data-copy-label=""
        >
          {labelEditor ?? children ?? label}
        </span>
      )}
      {face.right && slot('right', face.right, rightName)}
      {!face.showLabel && (labelEditor
        ? <span className={cn(styles.iconLabelEditor, 'absolute inset-0 grid items-center overflow-auto bg-portfolio-surface text-nowrap text-portfolio-text')}>{labelEditor}</span>
        : <FaceTooltip label={label} />)}
    </>
  )
}

export function faceAttributes(face: ButtonFace, label: string, className = '') {
  return {
    'className': cn(styles.surface, 'inline-flex items-center gap-0 p-0', className),
    'data-button-face': '',
    'data-leading-icon': face.left ? true : undefined,
    'data-trailing-icon': face.right ? true : undefined,
    'data-icon-only': !face.showLabel || undefined,
    'aria-label': !face.showLabel ? label : undefined,
  }
}
