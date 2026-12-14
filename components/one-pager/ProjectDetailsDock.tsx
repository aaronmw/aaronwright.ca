'use client'

import { cn } from '@/lib/cn'
import { useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { copyEditShortcut, isCopyEditShortcut } from './copyShortcut'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicProjectLink } from '../mosaic/MosaicProjectLink'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { ProjectDetailsFrame, ProjectDetailsScroll } from './ProjectDetailsFrame'
import type { ProjectDetailsSheet } from './ProjectDetailsSheet'
import { useButtonFaceTarget } from './useButtonFaceTarget'
import { projectSlidesTarget, useTuningTarget } from './tuningTargets'
import { drawerFace } from '../portfolio/presentation/actionFaces'
import { faceAttributes, PortfolioButtonFace } from '../portfolio/presentation/PortfolioButtonFace'
import type { AnnotationLocation, AnnotationScope, SlideAnnotation } from '../mosaic/annotations'
import type { SelectAnnotation, SelectedAnnotation } from '../mosaic/ViewerAnnotations'
import { comparisonSides } from '../mosaic/comparison'
import { phaseLabels, projectSlideNotes, projectSlideTitle } from '../mosaic/projectSlides'
import type { ComparisonState, MosaicMedia } from '../mosaic/types'
import type { MosaicViewerProps, RenderDetailTitleEditor } from '../mosaic/useMosaicViewerTransition'
import { PortfolioMarkdown, PortfolioParagraph } from '../portfolio/presentation/PortfolioText'
import { ProjectCaptionSummary } from './ProjectCaption'
import { detailReadingOrder, nextReadingStop } from './detailReadingOrder'
import styles from './ProjectDetailsDock.module.css'

const slideNumbers = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

type ReadingDestination = ReturnType<typeof nextReadingStop>

// Keep the original 50px fade shallow enough for the portrait dock.
function dockFadeDepth(height: number) {
  return Math.min(50, height * 0.15)
}

function observeDockOverflow(dock: HTMLElement) {
  function updateEdges() {
    const height = dock.clientHeight
    const limit = dock.scrollHeight - height
    const overflowing = height > 0 && limit > 0
    dock.toggleAttribute('data-overflow-top', overflowing && dock.scrollTop > 0)
    // Rounded scrollHeight and clientHeight can leave a full CSS pixel at the bottom.
    dock.toggleAttribute('data-overflow-bottom', overflowing && limit - dock.scrollTop > 1)
  }
  function resize() {
    dock.style.setProperty('--dock-fade-depth', `${dockFadeDepth(dock.clientHeight)}px`)
    updateEdges()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(dock)
  // The summary can rewrap and the slide tree can grow inside the same viewport.
  for (const section of Array.from(dock.children)) observer.observe(section)
  dock.addEventListener('scroll', updateEdges, { passive: true })
  resize()
  return () => {
    observer.disconnect()
    dock.removeEventListener('scroll', updateEdges)
  }
}

function revealDockHeading(trigger: HTMLElement, afterReveal?: () => void) {
  const dock = trigger.closest<HTMLElement>(`.${styles.scroll}`)
  const drawer = trigger.closest<HTMLElement>(`.${styles.drawer}, .${styles.singleSlide}`)
  if (!dock || !drawer) return
  trigger.focus({ preventScroll: true })
  const scroll = () => {
    const view = dock.getBoundingClientRect()
    const note = drawer.getBoundingClientRect()
    const inset = dockFadeDepth(dock.clientHeight)
    if (note.top < view.top + inset || note.bottom > view.bottom - inset) {
      dock.scrollTop += note.top - view.top - inset
    }
  }
  scroll()
  // The outgoing drawer can still be collapsing above the new heading.
  let active = true
  const frame = requestAnimationFrame(() => {
    const transitions = dock.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSTransition)
    for (let el = dock.parentElement; el; el = el.parentElement) {
      transitions.push(...el.getAnimations().filter(animation => animation instanceof CSSTransition))
    }
    void Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
      if (!active) return
      if (document.activeElement === trigger) scroll()
      afterReveal?.()
    })
  })
  return () => { active = false; cancelAnimationFrame(frame) }
}

function DetailDrawer({
  title,
  caption,
  singleSlide = false,
  editor,
  targetId,
  nested = false,
  heading,
  readingIndex,
  revealRequest,
  openPanel,
  open,
  current,
  onToggle,
  children,
}: {
  title: string
  caption?: string
  singleSlide?: boolean
  editor?: RenderDetailTitleEditor
  targetId?: string
  nested?: boolean
  heading?: 'h4' | 'h5'
  readingIndex?: number
  revealRequest?: SelectedAnnotation
  openPanel?: (heading: HTMLElement) => void
  open: boolean
  current: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const id = useId()
  const { ref: bindFace, attributes, face: draftFace } = useButtonFaceTarget(targetId, () => edit())
  const configuredFace = draftFace ?? drawerFace()
  const face = open && configuredFace.left?.name === 'square-plus'
    ? { ...configuredFace, left: { ...configuredFace.left, name: 'square-minus' } }
    : configuredFace
  const showCaption = Boolean(caption && face.showLabel)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const Heading = heading ?? (nested ? 'h4' : 'h3')
  const [editing, setEditing] = useState<ReactNode>(null)
  const restoreFocus = useRef(false)
  const openLinkedPanel = useEffectEvent((heading: HTMLElement) => openPanel?.(heading))
  const panelRequested = Boolean(openPanel)
  function edit(click?: MouseEvent<HTMLButtonElement>) {
    setEditing(editor?.(focus => {
      restoreFocus.current = focus
      setEditing(null)
    }, click))
  }
  function editOnShortcut(event: KeyboardEvent<HTMLButtonElement>) {
    if (!editor || !isCopyEditShortcut(event.nativeEvent)) return
    event.preventDefault()
    event.stopPropagation()
    edit()
  }
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      button.current?.focus({ preventScroll: true })
    }
  }, [editing])
  useLayoutEffect(() => {
    const trigger = button.current
    if (!revealRequest?.fromRegion || !trigger) return
    if (revealRequest.request && !panelRequested) return
    return revealDockHeading(trigger, () => {
      if (panelRequested && trigger.parentElement) openLinkedPanel(trigger.parentElement)
    })
  }, [revealRequest, panelRequested])
  useLayoutEffect(() => {
    if (!open && panel.current?.contains(document.activeElement)) {
      button.current?.focus({ preventScroll: true })
    }
  }, [open])
  if (singleSlide) {
    return (
      <section className={styles.singleSlide}>
        <h3 ref={bindFace} {...attributes} className={cn(styles.singleHeading, 'grid min-h-control grid-cols-1 content-center font-heading')} data-reading-heading={readingIndex} tabIndex={-1}>
          {editing ?? (editor ? (
            <button
              type="button"
              ref={button}
              data-copy-label=""
              aria-label={`Edit ${title} title`}
              aria-keyshortcuts={copyEditShortcut}
              onKeyDown={editOnShortcut}
              onClick={event => edit(event.detail ? event : undefined)}
            >
              {title}
            </button>
          ) : <span>{title}</span>)}
        </h3>
        {children}
      </section>
    )
  }
  const appearance = faceAttributes(face, title, cn(styles.trigger, 'flex w-full items-center justify-between text-start font-heading'))
  const content = (
    <>
      <PortfolioButtonFace face={face} label={title} rightName="right" iconSize="label"
        labelEditor={editing} chevronClass={styles.chevron} labelClass={styles.drawerText} />
      {showCaption && (
        <small className={cn(styles.rowCaption, 'justify-self-end text-[0.75rem] font-normal whitespace-nowrap text-portfolio-text-dimmed')} id={`${id}-caption`}>{caption}</small>
      )}
    </>
  )
  return (
    <div className={cn(styles.drawer, 'relative grid')} data-nested={nested || undefined}>
      <div className={cn(styles.header, 'flex items-center gap-2')}>
        <Heading ref={bindFace} {...attributes} className={cn(styles.heading, 'm-0 min-w-0 flex-auto')}>
          {editing ? (
            <span {...appearance} data-expanded={open}>{content}</span>
          ) : (
            <button
              type="button"
              ref={button}
              {...appearance}
              data-reading-heading={readingIndex}
              aria-label={showCaption || !face.showLabel ? title : undefined}
              aria-describedby={showCaption && caption !== title ? `${id}-caption` : undefined}
              aria-expanded={open}
              aria-current={current || undefined}
              aria-controls={id}
              aria-keyshortcuts={editor ? copyEditShortcut : undefined}
              onKeyDown={editOnShortcut}
              onClick={event => {
                // The first click selects the drawer. The second belongs to rename.
                if (!editor || event.detail < 2) onToggle()
              }}
              onDoubleClick={editor ? edit : undefined}
            >
              {content}
            </button>
          )}
        </Heading>
      </div>
      <div ref={panel} id={id} className={cn(styles.reveal, 'grid')} inert={!open}>
        <div className={cn(styles.clip, 'min-h-0 overflow-hidden')}>{children}</div>
      </div>
    </div>
  )
}

function DetailNote({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className={cn(styles.note, 'leading-copy')}>
      <div className="portfolio-markdown">
        {children}
        {action && <PortfolioParagraph className={styles.readingLine}>{action}</PortfolioParagraph>}
      </div>
    </div>
  )
}

function SlideNote({ viewer, media, phase, action }: {
  viewer: MosaicViewerProps
  media: MosaicMedia
  phase: ComparisonState
  action: ReactNode
}) {
  const note = viewer.renderNote?.(viewer.project, media, phase)
  return (
    <DetailNote action={action}>
      {note?.editor ?? (
        <PortfolioMarkdown>
          {note?.markdown ?? projectSlideNotes(viewer.project, media, phase)}
        </PortfolioMarkdown>
      )}
    </DetailNote>
  )
}

export function ProjectDetailsDock({
  viewer,
  sheet,
  expanded,
  disabled,
  phase,
  selectSlide,
  selectPhase,
  annotation,
  readyAnnotationRequest,
  selectAnnotation,
  clearAnnotation,
}: {
  viewer: MosaicViewerProps
  sheet?: ProjectDetailsSheet
  expanded: boolean
  disabled: boolean
  phase: ComparisonState
  selectSlide: (index: number) => void
  selectPhase: (phase: ComparisonState) => void
  annotation?: SelectedAnnotation | null
  readyAnnotationRequest?: AnnotationLocation
  selectAnnotation?: SelectAnnotation
  clearAnnotation?: () => void
}) {
  const { project, index } = viewer
  const scrollId = useId()
  const singleSlide = project.media.length === 1
  const slideList = useTuningTarget(singleSlide ? undefined : projectSlidesTarget(project.id))
  const firstTitle = useRef<HTMLElement | null>(null)
  function keepTitleGesture(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return
    if (event.detail === 1) {
      firstTitle.current = event.target.closest('button[aria-expanded][aria-keyshortcuts]')?.parentElement ?? null
      return
    }
    // Selecting a slide can move its heading between the clicks. The second
    // click still belongs to that title, even when its notes are now under it.
    const heading = firstTitle.current
    if (event.detail !== 2 || !heading?.isConnected || heading.contains(event.target)) return
    event.preventDefault()
    event.stopPropagation()
    if (event.type === 'dblclick') {
      firstTitle.current = null
      heading.dispatchEvent(new Event('portfolio-edit-label'))
    }
  }
  const selection = `${project.media[index].id}:${phase}`
  // A visitor can fold the selected drawer without deselecting the image.
  // Any new viewer selection opens its corresponding notes immediately.
  const [folded, setFolded] = useState<{
    selection: string
    level: 'slide' | 'phase'
  } | null>(null)
  if (folded && (folded.selection !== selection || annotation)) setFolded(null)
  const pane = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (pane.current) return observeDockOverflow(pane.current)
  }, [])
  const stops = useMemo(() => detailReadingOrder(project.media), [project.media])
  const pending = useRef<ReadingDestination | null>(null)
  const [arrival, setArrival] = useState<ReadingDestination | null>(null)

  function readingIndex(media: MosaicMedia, scope: AnnotationScope, note?: SlideAnnotation) {
    return stops.findIndex(stop => project.media[stop.slideIndex] === media && stop.scope === scope && stop.note === note)
  }
  function openReadingStop(destination: ReadingDestination) {
    const { scope, note } = destination.stop
    setFolded(null)
    if (note) selectAnnotation?.(scope, note, false)
    else {
      clearAnnotation?.()
      if (scope !== 'slide') selectPhase(scope)
    }
    setArrival(destination)
  }
  // Phase and annotation selection belong to the active slide. Wait for the
  // carousel to confirm the index before applying either to another slide.
  const finishSlideChange = useEffectEvent(() => {
    const destination = pending.current
    pending.current = null
    if (destination?.stop.slideIndex === index && !disabled) openReadingStop(destination)
  })
  useLayoutEffect(() => { finishSlideChange() }, [index])
  useLayoutEffect(() => {
    const dock = pane.current
    if (!dock || !arrival) return
    if (arrival.restart) {
      dock.focus({ preventScroll: true })
      dock.scrollTop = 0
      return
    }
    const heading = dock.querySelector<HTMLElement>(`[data-reading-heading="${arrival.position}"]`)
    if (heading) return revealDockHeading(heading)
  }, [arrival])

  function readingAction(position: number) {
    const destination = nextReadingStop(stops, position)
    if (singleSlide && destination.restart) return null

    function advance() {
      if (disabled || !expanded) return
      if (destination.stop.slideIndex === index) openReadingStop(destination)
      else if (!pending.current) {
        pending.current = destination
        selectSlide(destination.stop.slideIndex)
      }
    }
    return (
      <MosaicViewerButton
        action={destination.restart ? 'back-to-start' : 'next-detail'}
        onClick={advance}
      />
    )
  }
  const intro = viewer.renderDetailIntro?.(project)
  function titleFor(media: MosaicMedia, state?: ComparisonState) {
    const title = projectSlideTitle(media, state)
    return viewer.renderDetailTitle?.(project, media, state, title) ?? { title }
  }
  function annotationNotes(media: MosaicMedia, scope: AnnotationScope) {
    const notes = media.annotations?.[scope]
    if (!notes?.length) return null
    return (
      <div className={styles.phases}>
        {notes.map(note => {
          const position = readingIndex(media, scope, note)
          const copy = viewer.renderAnnotation?.(project, media, scope, note)
          const active = annotation?.mediaId === media.id && annotation.scope === scope && annotation.id === note.id
          return (
            <DetailDrawer
              key={note.id}
              title={note.title}
              editor={copy?.editor}
              targetId={copy?.targetId}
              nested
              heading={scope === 'slide' ? 'h4' : 'h5'}
              readingIndex={position}
              current={active}
              open={active}
              revealRequest={active ? annotation : undefined}
              openPanel={active && readyAnnotationRequest && annotation.request === readyAnnotationRequest
                && copy?.openPanel ? heading => {
                  copy.openPanel?.(heading)
                  viewer.finishAnnotationRequest?.(readyAnnotationRequest)
                } : undefined}
              onToggle={() => {
                if (active) clearAnnotation?.()
                else selectAnnotation?.(scope, note, false)
              }}
            >
              <DetailNote action={readingAction(position)}>
                {copy?.body ?? <PortfolioMarkdown>{note.markdown}</PortfolioMarkdown>}
              </DetailNote>
            </DetailDrawer>
          )
        })}
      </div>
    )
  }
  function slideNotes(media: MosaicMedia, scope: AnnotationScope, position: number) {
    return (
      <>
        <SlideNote viewer={viewer} media={media} phase={scope === 'slide' ? 'midpoint' : scope}
          action={readingAction(position)} />
        {annotationNotes(media, scope)}
      </>
    )
  }
  return (
    <ProjectDetailsFrame
      project={project}
      sheet={sheet}
      scrollId={scrollId}
      intro={intro}
      elasticSlideGap={viewer.elasticSlideGap}
      data-project-details-dock=""
      data-expanded={expanded}
      aria-label={`${project.title} details`}
      inert={disabled || !expanded}
      {...stopNavigationEventsPropagation()}
      onKeyDown={event => {
        if (event.key !== 'Escape') event.stopPropagation()
      }}
      onClick={event => event.stopPropagation()}
    >
      <ProjectDetailsScroll
        ref={pane}
        id={scrollId}
        onClickCapture={viewer.renderDetailTitle ? keepTitleGesture : undefined}
        onDoubleClickCapture={viewer.renderDetailTitle ? keepTitleGesture : undefined}
        role="region"
        aria-label="Project details"
        tabIndex={0}
        inert={!expanded || (sheet && !sheet.full)}
      >
        <div className={cn(styles.copy, 'grid gap-viewer text-copy leading-copy font-copy')}>
          <ProjectCaptionSummary project={project} content={intro} />
          {project.url && <MosaicProjectLink projectId={project.id} href={project.url} title={project.title} />}
        </div>
        <div {...slideList} className={cn(styles.slides, 'relative grid grid-cols-1')} style={{
          '--slide-count': project.media.length,
          ...(viewer.sidebarBranches && {
            '--branch-weight': `${viewer.sidebarBranches.weight}px`,
            '--branch-opacity': `${viewer.sidebarBranches.opacity}%`,
            '--branch-length-scale': viewer.sidebarBranches.length / 100,
            '--icon-gap-scale': viewer.sidebarBranches.iconGap / 100,
          }),
        } as CSSProperties}>
          {project.media.map((media, slideIndex) => {
            const current = slideIndex === index
            const position = media.comparison ? undefined : readingIndex(media, 'slide')
            const open = singleSlide || (current && folded?.level !== 'slide')
            return (
              <DetailDrawer
                key={media.id}
                {...titleFor(media)}
                caption={`Slide ${slideNumbers[slideIndex] ?? slideIndex + 1}`}
                singleSlide={singleSlide}
                readingIndex={position}
                current={current}
                open={open}
                onToggle={() => {
                  clearAnnotation?.()
                  setFolded(open ? { selection, level: 'slide' } : null)
                  if (!current) selectSlide(slideIndex)
                }}
              >
                {position === undefined ? (
                  <div className={styles.phases}>
                    {annotationNotes(media, 'slide')}
                    {comparisonSides.map(state => {
                      const position = readingIndex(media, state)
                      const selected = current && phase === state
                      const visible = open && selected && folded?.level !== 'phase'
                      return (
                        <DetailDrawer
                          key={state}
                          {...titleFor(media, state)}
                          caption={phaseLabels[state]}
                          nested
                          readingIndex={position}
                          current={selected}
                          open={visible}
                          onToggle={() => {
                            clearAnnotation?.()
                            setFolded(visible ? { selection, level: 'phase' } : null)
                            if (!visible) selectPhase(state)
                          }}
                        >
                          {slideNotes(media, state, position)}
                        </DetailDrawer>
                      )
                    })}
                  </div>
                ) : slideNotes(media, 'slide', position)}
              </DetailDrawer>
            )
          })}
        </div>
      </ProjectDetailsScroll>
    </ProjectDetailsFrame>
  )
}
