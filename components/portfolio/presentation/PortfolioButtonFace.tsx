'use client'
import { cn } from '@/lib/cn'
import { useCallback, type ReactNode } from 'react'
import type { ButtonFace, ButtonIcon } from '@aaronmw/dev-panel/element-tuning'
import { PortfolioIcon } from './PortfolioIcon'
import { portfolioGlyph, type PortfolioIconName } from './actionFaces'
import styles from './PortfolioButtonFace.module.css'

/** The tooltip participates in the top layer so scrolling drawers cannot clip it. */
function FaceTooltip({ label }: { label: string }) {
  const bind = useCallback((tip: HTMLSpanElement | null) => {
    const action = tip?.closest<HTMLElement>('button, a')
    if (!tip || !action) return
    const controller = new AbortController()
    const options = { signal: controller.signal }
    function show() {
      if (!tip || !action || !tip.isConnected) return
      tip.showPopover()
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
    const hide = () => tip.hidePopover()
    action.addEventListener('pointerenter', show, options)
    action.addEventListener('focus', show, options)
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
    return () => controller.abort()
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
