'use client'

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { createComparisonDissolve } from './createComparisonDissolve'
import styles from './ImageComparison.module.css'

/** React owns the value; the canvas owner paints only while a pixel transition is active. */
export function ComparisonDissolve({
  value,
  disabled,
  root,
  before,
  after,
}: {
  root: RefObject<HTMLDivElement | null>
  before: RefObject<HTMLImageElement | null>
  after: RefObject<HTMLImageElement | null>
  value: number
  disabled: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pixel = useRef<HTMLSpanElement>(null)
  const controller = useRef<ReturnType<typeof createComparisonDissolve>>(null)
  const initial = useRef({ value, disabled })
  useLayoutEffect(() => {
    if (
      !root.current ||
      !before.current ||
      !after.current ||
      !canvas.current ||
      !pixel.current
    )
      return
    const owner = createComparisonDissolve(
      root.current,
      before.current,
      after.current,
      canvas.current,
      pixel.current,
      initial.current.value,
      !initial.current.disabled,
    )
    controller.current = owner
    return () => {
      owner?.destroy()
      controller.current = null
    }
  }, [root, before, after])
  useLayoutEffect(() => {
    // Consumers can capture first, then settle the effect during a handoff.
    controller.current?.update(value, !disabled)
  }, [value, disabled])
  return (
    <>
      <span
        ref={pixel}
        className={styles.dissolvePixel}
        aria-hidden="true"
      />
      <canvas
        ref={canvas}
        className={styles.dissolve}
        data-comparison-dissolve
        aria-hidden="true"
        hidden
      />
    </>
  )
}
