'use client'

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicProjectLink } from '../mosaic/MosaicProjectLink'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import type { AnnotationScope } from '../mosaic/annotations'
import type { SelectAnnotation, SelectedAnnotation } from '../mosaic/ViewerAnnotations'
import { comparisonSides } from '../mosaic/comparison'
import { projectSlideNotes, projectSlideTitle } from '../mosaic/projectSlides'
import type { ComparisonState, MosaicMedia } from '../mosaic/types'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import { PortfolioIcon } from '../portfolio/presentation/PortfolioIcon'
import { PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { ProjectCaption } from './ProjectCaption'
import { onePagerGroups } from './projects'
import styles from './ProjectDetailsDock.module.css'

function DetailDrawer({
  title,
  editor,
  nested,
  heading,
  revealRequest,
  open,
  current,
  onToggle,
  children,
}: {
  title: string
  editor?: (finish: (restoreFocus: boolean) => void) => ReactNode
  nested?: boolean
  heading?: 'h4' | 'h5'
  revealRequest?: SelectedAnnotation
  open: boolean
  current: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const Heading = heading ?? (nested ? 'h4' : 'h3')
  const [editing, setEditing] = useState(false)
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      button.current?.focus({ preventScroll: true })
    }
  }, [editing])
  useLayoutEffect(() => {
    const trigger = button.current
    if (!revealRequest?.fromRegion || !trigger) return
    trigger.focus({ preventScroll: true })
    const scroll = () => {
      const dock = trigger.closest<HTMLElement>(`.${styles.scroll}`)
      const drawer = trigger.closest<HTMLElement>(`.${styles.drawer}`)
      if (!dock || !drawer) return
      const view = dock.getBoundingClientRect()
      const note = drawer.getBoundingClientRect()
      // Keep the title and body together. Long notes start at the dock's top.
      if (note.top < view.top || note.bottom > view.bottom)
        dock.scrollTop += note.top - view.top
    }
    scroll()
    // The dock and its ancestor drawers can expand in the same interaction.
    // Measure once more when their CSS transitions settle.
    let current = true
    const frame = requestAnimationFrame(() => {
      const transitions: Promise<unknown>[] = (panel.current?.getAnimations() ?? []).map(animation => animation.finished)
      for (let el: HTMLElement | null = trigger; el; el = el.parentElement) {
        for (const animation of el.getAnimations()) {
          if (animation instanceof CSSTransition) transitions.push(animation.finished)
        }
      }
      void Promise.allSettled(transitions).then(() => {
        if (current && document.activeElement === trigger) scroll()
      })
    })
    return () => { current = false; cancelAnimationFrame(frame) }
  }, [revealRequest])
  const chevron = <PortfolioIcon name="right" size="label" className={styles.chevron} />
  useLayoutEffect(() => {
    if (!open && panel.current?.contains(document.activeElement)) {
      button.current?.focus({ preventScroll: true })
    }
  }, [open])
  return (
    <div className={styles.drawer} data-nested={nested || undefined}>
      <div className={styles.header}>
        <Heading className={styles.heading}>
          {editing && editor ? (
            <span className={styles.editingRow} data-expanded={open}>
              {editor(focus => {
                restoreFocus.current = focus
                setEditing(false)
              })}
              {chevron}
            </span>
          ) : (
            <button
              type="button"
              ref={button}
              className={styles.trigger}
              aria-expanded={open}
              aria-current={current || undefined}
              aria-controls={id}
              aria-keyshortcuts={editor ? 'F2' : undefined}
              onKeyDown={event => {
                if (editor && event.key === 'F2') {
                  event.preventDefault()
                  setEditing(true)
                }
              }}
              onClick={event => {
                // The first click selects the drawer. The second belongs to rename.
                if (!editor || event.detail < 2) onToggle()
              }}
              onDoubleClick={editor ? () => setEditing(true) : undefined}
            >
              {editor ? <span className={styles.editableTitle}>{title}</span> : title}
              {chevron}
            </button>
          )}
        </Heading>
      </div>
      <div ref={panel} id={id} className={styles.reveal} inert={!open}>
        <div className={styles.clip}>{children}</div>
      </div>
    </div>
  )
}

function SlideNote({ viewer, media, phase }: {
  viewer: MosaicViewerProps
  media: MosaicMedia
  phase: ComparisonState
}) {
  const note = viewer.renderNote?.(viewer.project, media, phase)
  return (
    <div className={`portfolio-markdown ${styles.note}`}>
      {note?.editor ?? (
        <PortfolioMarkdown>
          {note?.markdown ?? projectSlideNotes(viewer.project, media, phase)}
        </PortfolioMarkdown>
      )}
    </div>
  )
}

export function ProjectDetailsDock({
  viewer,
  expanded,
  toggle,
  disabled,
  phase,
  selectSlide,
  selectPhase,
  annotation,
  selectAnnotation,
  clearAnnotation,
}: {
  viewer: MosaicViewerProps
  expanded: boolean
  toggle: () => void
  disabled: boolean
  phase: ComparisonState
  selectSlide: (index: number) => void
  selectPhase: (phase: ComparisonState) => void
  annotation?: SelectedAnnotation | null
  selectAnnotation?: SelectAnnotation
  clearAnnotation?: () => void
}) {
  const { project, index } = viewer
  const contentId = useId()
  const selection = `${index}:${phase}`
  // A visitor can fold the selected drawer without deselecting the image.
  // Any new viewer selection opens its corresponding notes immediately.
  const [folded, setFolded] = useState<{
    selection: string
    level: 'slide' | 'phase'
  } | null>(null)
  if (folded && (folded.selection !== selection || annotation)) setFolded(null)
  const category = onePagerGroups.find(group => group.projects.some(id => id === project.id))
  function titleFor(media: MosaicMedia, state?: ComparisonState) {
    const title = projectSlideTitle(project, media, state)
    return viewer.renderDetailTitle?.(project, media, state, title) ?? { title }
  }
  function slideNotes(media: MosaicMedia, scope: AnnotationScope) {
    const notes = media.annotations?.[scope]
    return (
      <>
        <SlideNote viewer={viewer} media={media} phase={scope === 'slide' ? 'midpoint' : scope} />
        {Boolean(notes?.length) && (
          <div className={styles.phases}>
            {notes?.map(note => {
              const active = annotation?.mediaId === media.id && annotation.scope === scope && annotation.id === note.id
              return (
                <DetailDrawer
                  key={note.id}
                  title={note.title}
                  nested
                  heading={scope === 'slide' ? 'h4' : 'h5'}
                  current={active}
                  open={active}
                  revealRequest={active ? annotation : undefined}
                  onToggle={() => {
                    if (active) clearAnnotation?.()
                    else selectAnnotation?.(scope, note, false)
                  }}
                >
                  <div className={`portfolio-markdown ${styles.note}`}>
                    <PortfolioMarkdown>{note.markdown}</PortfolioMarkdown>
                  </div>
                </DetailDrawer>
              )
            })}
          </div>
        )}
      </>
    )
  }
  return (
    <aside
      className={styles.dock}
      data-project-details-dock=""
      data-expanded={expanded}
      aria-label={`${project.title} details`}
      inert={disabled}
      {...stopNavigationEventsPropagation()}
      onKeyDown={event => {
        if (event.key !== 'Escape') event.stopPropagation()
      }}
      onClick={event => event.stopPropagation()}
    >
      <div className={styles.rail}>
        <MosaicViewerButton
          className={styles.toggle}
          label={expanded ? 'Hide project details' : 'Show project details'}
          aria-controls={contentId}
          aria-expanded={expanded}
          disabled={disabled}
          onClick={toggle}
        >
          <PortfolioIcon name="notes" size="label" />
        </MosaicViewerButton>
      </div>
      <div
        className={styles.scroll}
        role="region"
        aria-label="Project details"
        tabIndex={0}
        id={contentId}
        inert={!expanded}
      >
        <div className={styles.copy}>
          <ProjectCaption
            heading="h2"
            project={project}
            category={category?.title}
            content={viewer.renderDetailIntro?.(project)}
          />
          {project.url && <MosaicProjectLink href={project.url} title={project.title} />}
        </div>
        <div className={styles.slides}>
          {project.media.map((media, slideIndex) => {
            const current = slideIndex === index
            const open = current && folded?.level !== 'slide'
            return (
              <DetailDrawer
                key={media.id}
                {...titleFor(media)}
                current={current}
                open={open}
                onToggle={() => {
                  clearAnnotation?.()
                  setFolded(open ? { selection, level: 'slide' } : null)
                  if (!current) selectSlide(slideIndex)
                }}
              >
                {media.comparison ? (
                  <div className={styles.phases}>
                    {comparisonSides.map(state => {
                      const selected = current && phase === state
                      const visible = open && selected && folded?.level !== 'phase'
                      return (
                        <DetailDrawer
                          key={state}
                          {...titleFor(media, state)}
                          nested
                          current={selected}
                          open={visible}
                          onToggle={() => {
                            clearAnnotation?.()
                            setFolded(visible ? { selection, level: 'phase' } : null)
                            if (!visible) selectPhase(state)
                          }}
                        >
                          {slideNotes(media, state)}
                        </DetailDrawer>
                      )
                    })}
                  </div>
                ) : slideNotes(media, 'slide')}
              </DetailDrawer>
            )
          })}
        </div>
      </div>
    </aside>
  )
}
