'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from './motion'
import type { ComparisonState } from './types'
import { defaultPhaseTransitionSeconds, defaultOpeningRevealSeconds } from '../gallery/settings'
import { comparisonSide, comparisonState, resetComparison } from './comparison'
import type { MosaicViewerProps } from './useMosaicViewerTransition'

const phasePosition: Record<ComparisonState, number> = { before: 100, midpoint: 50, after: 0 }

/** Comparison edits last for this viewer session, including trips to other slides. */
export function useMosaicViewerComparison({
  project,
  index,
  open,
  phaseTransitionSeconds = defaultPhaseTransitionSeconds,
  initialComparisonValue = 50,
  projectSlides,
  dockedDetails,
  openingRevealSeconds = defaultOpeningRevealSeconds,
}: MosaicViewerProps) {
  const classify = dockedDetails ? comparisonSide : comparisonState
  const introduced = useRef(new Set<string>())
  const mediaId = project.media[index].id
  const [split, setSplit] = useState<{ value: number; state: ComparisonState }>(() => ({
    value: initialComparisonValue,
    state: dockedDetails ? 'before' : comparisonState(initialComparisonValue),
  }))
  const travel = useRef<gsap.core.Tween | null>(null)
  useLayoutEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const finishIfReduced = () => {
      if (preference.matches) travel.current?.progress(1)
    }
    preference.addEventListener('change', finishIfReduced)
    return () => {
      preference.removeEventListener('change', finishIfReduced)
      travel.current?.kill()
    }
  }, [open, index])

  function stopPhaseTravel() {
    travel.current?.kill()
  }

  function animatePhase(state: ComparisonState, duration: number) {
    stopPhaseTravel()
    const target = phasePosition[state]
    if (duration <= 0 || split.value === target ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSplit({ value: target, state })
      return
    }
    // Keep the selected drawer open while the divider crosses other phases.
    const position = { value: split.value }
    setSplit({ value: position.value, state })
    travel.current = gsap.to(position, {
      value: target,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => setSplit({ value: position.value, state }),
      onComplete: () => { travel.current = null },
      onInterrupt: () => {
        travel.current = null
        setSplit(previous => ({ value: previous.value, state: classify(previous.value, previous.state) }))
      },
    })
  }

  function revealBefore() {
    if (!open || !dockedDetails || introduced.current.has(mediaId)) return
    introduced.current.add(mediaId)
    animatePhase('before', openingRevealSeconds)
  }
  function selectPhase(state: ComparisonState) {
    introduced.current.add(mediaId)
    animatePhase(state, phaseTransitionSeconds)
  }
  function grabComparison() {
    introduced.current.add(mediaId)
    stopPhaseTravel()
  }
  function changeComparison(value: number) {
    stopPhaseTravel()
    setSplit(previous => ({
      value,
      state: classify(value, previous.state),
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
  return { split, changeComparison, selectPhase, grabComparison, revealBefore, prepareClose }
}
