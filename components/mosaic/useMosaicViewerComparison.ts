'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from './motion'
import type { OpeningSweep } from '../gallery/openingSweep'
import type { ComparisonState } from './types'
import { defaultPhaseTransitionSeconds, defaultOpeningRevealSeconds } from '../gallery/settings'
import { comparisonSide, comparisonState, resetComparison } from './comparison'
import type { MosaicViewerProps } from './useMosaicViewerTransition'

const phasePosition = {
  before: { value: 100, logoOffset: 1 },
  midpoint: { value: 50, logoOffset: 0 },
  after: { value: 0, logoOffset: -1 },
}
const centerSnapWidthPercent = 25
type Split = { value: number; state: ComparisonState; skew?: number; logoOffset: number; readingSide?: 'before' | 'after' }

/** Comparison edits last for this viewer session, including trips to other slides. */
export function useMosaicViewerComparison({
  project,
  index,
  open,
  phaseTransitionSeconds = defaultPhaseTransitionSeconds,
  initialComparisonValue = 50,
  initialDestination,
  projectSlides,
  dockedDetails,
  openingRevealSeconds = defaultOpeningRevealSeconds,
}: MosaicViewerProps) {
  const classify = dockedDetails ? comparisonSide : comparisonState
  // A direct tree choice owns the initial side, including the first reveal.
  const side = initialDestination?.scope
  const target = initialDestination && (side === 'before' || side === 'after')
    ? { id: initialDestination.mediaId, phase: side } as const : undefined
  const introduced = useRef(new Set(target ? [target.id] : []))
  const mediaId = project.media[index].id
  function initialSplit(id: string): Split {
    if (target?.id === id) return { ...phasePosition[target.phase], state: target.phase }
    const value = id === project.media[0].id ? initialComparisonValue : 50
    return { value, logoOffset: 0, state: dockedDetails ? 'before' : comparisonState(value) }
  }
  const [splits, setSplits] = useState<Record<string, Split>>({})
  const splitFor = (id: string) => splits[id] ?? initialSplit(id)
  const split = splitFor(mediaId)
  // Animation callbacks retain their originating slide even during a carousel change.
  function setSplit(next: Split | ((previous: Split) => Split)) {
    setSplits(previous => {
      const last = previous[mediaId] ?? initialSplit(mediaId)
      const position = typeof next === 'function' ? next(last) : next
      // A centered divider has no note of its own. Remember the last side per slide.
      const readingSide = last.state === 'midpoint' ? last.readingSide : last.state
      return {
        ...previous,
        [mediaId]: position.state === 'midpoint' ? { ...position, readingSide } : position,
      }
    })
  }
  const travel = useRef<gsap.core.Tween | null>(null)
  useLayoutEffect(() => {
    return () => {
      const tween = travel.current
      travel.current = null
      if (!tween || tween.progress() === 1) return
      // Leaving mid-reveal isn't a grab. Don't classify a passing frame as
      // a choice, or carry its handle offset and tilt into the next visit.
      tween.eventCallback('onInterrupt', null)
      tween.kill()
      setSplit({ ...phasePosition.midpoint, state: 'midpoint' })
    }
  }, [mediaId])

  useLayoutEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const finishIfReduced = () => {
      if (preference.matches) travel.current?.progress(1)
    }
    preference.addEventListener('change', finishIfReduced)
    return () => {
      preference.removeEventListener('change', finishIfReduced)
      travel.current?.kill()
      travel.current = null
    }
  }, [open])

  function stopPhaseTravel() {
    travel.current?.kill()
    travel.current = null
  }

  function animatePhase(state: ComparisonState, duration: number, start = split) {
    stopPhaseTravel()
    const target = phasePosition[state]
    const atTarget = start.value === target.value && start.logoOffset === target.logoOffset
    if (duration <= 0 || atTarget || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSplit({ ...target, state })
      return
    }
    // Keep the selected drawer open while the divider crosses other phases.
    const position = {
      value: start.value,
      logoOffset: start.logoOffset,
      ...(start.skew !== undefined && { skew: start.skew }),
    }
    setSplit({ ...position, state })
    travel.current = gsap.to(position, {
      ...target,
      ...(start.skew !== undefined && { skew: 0 }),
      duration,
      ease: 'power2.inOut',
      onUpdate: () => setSplit({ ...position, state }),
      onComplete: () => {
        travel.current = null
        setSplit({ ...target, state })
      },
      onInterrupt: () => {
        travel.current = null
        setSplit(previous => ({ ...previous, skew: undefined, state: classify(previous.value, previous.state) }))
      },
    })
  }

  function revealBefore() {
    if (!open || !dockedDetails || introduced.current.has(mediaId)) return
    introduced.current.add(mediaId)
    animatePhase('before', openingRevealSeconds)
  }
  function handoffComparison(sweep: OpeningSweep) {
    if (introduced.current.has(mediaId)) return
    introduced.current.add(mediaId)
    travel.current = sweep.handoff(({ value, skew, logoOffset }) => {
      setSplit({ value, logoOffset, skew: value === 100 ? undefined : skew, state: 'before' })
    })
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
      logoOffset: 0,
      state: classify(value, previous.state),
    }))
  }
  function releaseComparison(value: number) {
    const center = phasePosition.midpoint.value
    const side = value < center ? 'after' : 'before'
    const state = Math.abs(value - center) <= centerSnapWidthPercent / 2 ? 'midpoint' : side
    animatePhase(state, phaseTransitionSeconds, { value, state, logoOffset: 0 })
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
  return { split, splitFor, changeComparison, releaseComparison, selectPhase, grabComparison, revealBefore, prepareClose, handoffComparison }
}
