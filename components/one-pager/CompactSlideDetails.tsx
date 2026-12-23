'use client'

import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { cn } from '@/lib/cn'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { ScrollViewport, scrollFadeDepth } from '../mosaic/ScrollViewport'
import type { AnnotationLocation } from '../mosaic/annotations'
import { phaseLabels } from '../mosaic/projectSlides'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import type { SelectedAnnotation } from '../mosaic/ViewerAnnotations'
import { PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { copyEditShortcut, isCopyEditShortcut } from './copyShortcut'
import {
  adjacentReadingStop,
  readingActionInstance,
  readingDestination,
  type ReadingStop,
} from './detailReadingOrder'
import {
  DetailNote,
  SlideNote,
  detailTitle,
  nextProjectAction,
  type DetailTitle,
} from './ProjectSlideNote'
import { projectSlidesTarget, useTuningTarget } from './tuningTargets'
import { useButtonFaceTarget } from './useButtonFaceTarget'
import styles from './ProjectDetailsDock.module.css'

function ReadingHeading({
  title,
  editor,
  targetId,
  caption,
  level: Heading,
}: DetailTitle & {
  caption?: string
  level: 'h3' | 'h4'
}) {
  const [editing, setEditing] = useState<ReactNode>(null)
  const button = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const { ref, attributes } = useButtonFaceTarget(targetId, () => edit())
  function edit(event?: MouseEvent<HTMLButtonElement>) {
    setEditing(
      editor?.((restore) => {
        restoreFocus.current = restore
        setEditing(null)
      }, event),
    )
  }
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      button.current?.focus({ preventScroll: true })
    }
  }, [editing])
  return (
    <Heading
      ref={ref}
      {...attributes}
      tabIndex={-1}
      className={cn(
        styles.readingHeading,
        'm-0 flex items-center justify-between gap-stroke font-heading',
      )}
    >
      {editing ??
        (editor ? (
          <button
            type="button"
            ref={button}
            data-copy-label=""
            aria-label={`Edit ${title} title`}
            className="min-w-0 cursor-text border-0 bg-transparent p-0 text-start text-inherit"
            aria-keyshortcuts={copyEditShortcut}
            onClick={(event) => {
              if (!event.detail) edit()
              else if (Heading === 'h4') edit(event)
            }}
            onDoubleClick={Heading === 'h3' ? edit : undefined}
            onKeyDown={(event) => {
              if (!isCopyEditShortcut(event.nativeEvent)) return
              event.preventDefault()
              event.stopPropagation()
              edit()
            }}
          >
            {title}
          </button>
        ) : (
          <span data-copy-label="">{title}</span>
        ))}
      {caption && caption !== title && (
        <small className="text-[0.75rem] font-normal whitespace-nowrap">
          {caption}
        </small>
      )}
    </Heading>
  )
}

export function CompactSlideDetails({
  viewer,
  full,
  excerpt,
  position,
  annotation,
  readyAnnotationRequest,
  stops,
  navigate,
  pane,
}: {
  viewer: MosaicViewerProps
  full: boolean
  excerpt: boolean
  position: number
  annotation?: SelectedAnnotation | null
  readyAnnotationRequest?: AnnotationLocation
  stops: ReadingStop[]
  navigate?: (destination: ReturnType<typeof readingDestination>) => void
  pane?: RefObject<HTMLDivElement | null>
}) {
  const { project, index } = viewer
  const media = project.media[index]
  const current = stops[position]
  const count = project.media.length
  const counter = count > 1 ? `Slide ${index + 1} / ${count}` : undefined
  const section = useRef<HTMLElement>(null)
  const slideList = useTuningTarget(
    count > 1 ? projectSlidesTarget(project.id) : undefined,
  )

  const slide = detailTitle(viewer, project, media)
  function noteTitle(stop: ReadingStop): DetailTitle {
    if (stop.note) return { title: stop.note.title }
    return stop.scope === 'slide'
      ? slide
      : detailTitle(viewer, project, media, stop.scope)
  }
  const heading = noteTitle(current)
  const copy =
    current.note &&
    viewer.renderAnnotation?.(project, media, current.scope, current.note)
  const selection =
    annotation?.mediaId === media.id && current.note ? annotation : null
  const request = selection?.request
  const hasEditor = Boolean(copy?.openPanel)
  const openEditor = useEffectEvent(
    (heading: HTMLElement, location: AnnotationLocation) => {
      copy?.openPanel?.(heading)
      viewer.finishAnnotationRequest?.(location)
    },
  )

  // Moving between notes should reveal the new text without scrolling the media or page.
  const previous = useRef(viewer.initialDestination ? -1 : position)
  useLayoutEffect(() => {
    const changed = previous.current !== position
    previous.current = position
    const viewport = pane?.current
    const start = section.current
    if (!viewport || !start) return
    if (excerpt) {
      viewport.scrollTop = 0
      return
    }
    if (changed || selection?.fromRegion) {
      viewport.scrollTop +=
        start.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top -
        scrollFadeDepth(viewport.clientHeight)
    }
    if (!selection?.fromRegion) return
    const noteHeading = start.querySelector('h4')
    noteHeading?.focus({ preventScroll: true })
    if (
      noteHeading &&
      request &&
      request === readyAnnotationRequest &&
      hasEditor
    )
      openEditor(noteHeading, request)
  }, [
    pane,
    position,
    excerpt,
    selection,
    request,
    readyAnnotationRequest,
    hasEditor,
  ])

  function step(direction: 'previous' | 'next') {
    const next = direction === 'next'
    const destination = adjacentReadingStop(stops, position, next ? 1 : -1)
    if (!destination) return next ? nextProjectAction(viewer, full) : null
    return (
      <MosaicViewerButton
        action={next ? 'next-detail' : 'previous-detail'}
        instance={readingActionInstance(project.media, current)}
        className={cn(
          'h-auto min-h-control max-w-full shrink',
          next && 'ms-auto',
        )}
        onClick={(event) => {
          if (!event.detail || destination.position === 0) {
            section.current
              ?.querySelector('h3')
              ?.focus({ preventScroll: true })
          }
          navigate?.(destination)
        }}
      />
    )
  }

  const previousAction = step('previous')
  const nextAction = step('next')
  const body = current.note ? (
    <DetailNote>
      {copy?.body ?? (
        <PortfolioMarkdown>{current.note.markdown}</PortfolioMarkdown>
      )}
    </DetailNote>
  ) : (
    <SlideNote
      viewer={viewer}
      media={media}
      phase={current.scope === 'slide' ? 'midpoint' : current.scope}
    />
  )
  const note = (
    <>
      {(current.note || current.scope !== 'slide') && (
        <ReadingHeading
          key={position}
          level="h4"
          {...heading}
          {...(copy && { editor: copy.editor, targetId: copy.targetId })}
          caption={
            current.scope !== 'slide' ? phaseLabels[current.scope] : undefined
          }
        />
      )}
      {body}
    </>
  )
  return (
    <section className={styles.compact} ref={section}>
      <div {...slideList} className={styles.readingTitle}>
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {[
            counter,
            slide.title,
            current.note || current.scope !== 'slide' ? heading.title : '',
          ]
            .filter(Boolean)
            .join(', ')}
        </span>
        <ReadingHeading level="h3" {...slide} caption={counter} />
      </div>
      {excerpt ? (
        <ScrollViewport
          key={position}
          data-reading-preview=""
          className="overflow-hidden"
          inert
        >
          {note}
        </ScrollViewport>
      ) : (
        note
      )}
      {(previousAction || nextAction) && (
        <div
          className={cn(
            styles.readingActions,
            'flex flex-wrap items-stretch justify-between gap-stroke',
          )}
        >
          {previousAction}
          {nextAction}
        </div>
      )}
    </section>
  )
}
