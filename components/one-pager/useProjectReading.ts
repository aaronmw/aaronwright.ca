'use client'

import {
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ComparisonState } from '../mosaic/types'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import type {
  SelectAnnotation,
  SelectedAnnotation,
} from '../mosaic/ViewerAnnotations'
import {
  activeReadingIndex,
  projectReading,
  readingDestination,
} from './detailReadingOrder'

type Destination = ReturnType<typeof readingDestination>
type Arrival = { destination: Destination; focusDetails: boolean }

/** The filmstrip, details and project tree share one pending slide change.
 * Apply a phase or annotation only once the carousel owns its destination. */
export function useProjectReading({
  viewer,
  phase,
  annotation,
  disabled,
  onNavigate,
  selectSlide,
  selectPhase,
  selectAnnotation,
  clearAnnotation,
}: {
  viewer: MosaicViewerProps
  phase: ComparisonState
  annotation: SelectedAnnotation | null
  disabled: boolean
  onNavigate: () => void
  selectSlide: (index: number) => void
  selectPhase: (phase: ComparisonState) => void
  selectAnnotation: SelectAnnotation
  clearAnnotation: () => void
}) {
  const { project, index } = viewer
  const { stops, nodes } = useMemo(
    () => projectReading(project.media),
    [project.media],
  )
  const position = activeReadingIndex(
    stops,
    index,
    project.media[index],
    phase,
    annotation,
  )
  const pending = useRef<Arrival | null>(null)
  const initial = useRef(
    viewer.dockedDetails ? viewer.initialDestination : undefined,
  )
  const [arrival, setArrival] = useState<Arrival | null>(null)

  function open(request: Arrival) {
    const { scope, note } = request.destination.stop
    if (note) selectAnnotation(scope, note, false)
    else {
      clearAnnotation()
      if (scope !== 'slide') selectPhase(scope)
    }
    setArrival(request)
  }

  function navigate(destination: Destination, focusDetails = true) {
    if (disabled || pending.current) return
    // The toolbar can open the tree while zoom hides the reading pane.
    onNavigate()
    const request = { destination, focusDetails }
    if (destination.stop.slideIndex === index) open(request)
    else {
      pending.current = request
      selectSlide(destination.stop.slideIndex)
    }
  }

  const finishSlideChange = useEffectEvent(() => {
    const request = pending.current
    pending.current = null
    if (request?.destination.stop.slideIndex === index && !disabled)
      open(request)
  })
  useLayoutEffect(() => {
    finishSlideChange()
  }, [index])

  const restoreDestination = useEffectEvent(() => {
    const target = initial.current
    if (!target || disabled) return
    initial.current = undefined
    const selected = stops.findIndex(
      (stop) =>
        project.media[stop.slideIndex].id === target.mediaId &&
        stop.scope === target.scope &&
        stop.note?.id === target.noteId,
    )
    if (selected < 0 || stops[selected].slideIndex !== index) return
    const request = {
      destination: readingDestination(stops, selected),
      focusDetails: true,
    }
    if (target.noteId) open(request)
    else setArrival(request)
  })
  useLayoutEffect(() => {
    restoreDestination()
  }, [disabled])

  return { stops, nodes, position, navigate, arrival }
}

export type ProjectReading = ReturnType<typeof useProjectReading>
