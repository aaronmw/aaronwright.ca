'use client'

import { useState, type HTMLAttributes } from 'react'
import { createSlideClickGuard } from './projectSlides'

/** Capture runs before the video control's native click listener. */
export function useMosaicViewerInput(
  guardMediaClicks: boolean,
  locked: boolean,
): HTMLAttributes<HTMLDivElement> {
  const [guard] = useState(createSlideClickGuard)
  return {
    onPointerDownCapture: event => {
      if (locked) {
        event.stopPropagation()
        return
      }
      if (guardMediaClicks) {
        guard.down(event.pointerId, event.clientX, event.clientY, event.isPrimary)
      }
    },
    onPointerMoveCapture: event => {
      if (guardMediaClicks) guard.move(event.pointerId, event.clientX, event.clientY)
    },
    onPointerUpCapture: event => guard.end(event.pointerId),
    onPointerCancelCapture: event => guard.end(event.pointerId, true),
    onClickCapture: event => {
      if (guardMediaClicks && guard.click(event.detail)) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
    onWheelCapture: event => {
      if (locked) event.stopPropagation()
    },
  }
}
