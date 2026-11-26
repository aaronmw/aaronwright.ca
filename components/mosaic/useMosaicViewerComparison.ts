'use client'

import { useState } from 'react'
import { comparisonState, resetComparison } from './comparison'
import type { MosaicViewerProps } from './useMosaicViewerTransition'

/** Comparison edits last for this viewer session, including trips to other slides. */
export function useMosaicViewerComparison({
  project,
  index,
  initialComparisonValue = 50,
  projectSlides,
}: MosaicViewerProps) {
  const [split, setSplit] = useState(() => ({
    value: initialComparisonValue,
    state: comparisonState(initialComparisonValue),
  }))
  function changeComparison(value: number) {
    setSplit(previous => ({
      value,
      state: comparisonState(value, previous.state),
    }))
  }
  const prepareClose =
    project.media[index].comparison && !projectSlides
      ? (signal: AbortSignal) =>
          resetComparison(
            split.value,
            changeComparison,
            signal,
            matchMedia('(prefers-reduced-motion: reduce)').matches,
          )
      : undefined
  return { split, changeComparison, prepareClose }
}
