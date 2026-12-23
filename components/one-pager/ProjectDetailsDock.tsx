'use client'

import { useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { MosaicViewerToolbar } from '../mosaic/MosaicViewerChrome'
import { DetailTree, projectTreeItems, revealDockHeading } from './ProjectDetailsTree'
import { ProjectDetailsFrame } from './ProjectDetailsFrame'
import { showsReadingExcerpt, type DetailsLayout, type ProjectDetailsSheet } from './ProjectDetailsSheet'
import type { AnnotationLocation } from '../mosaic/annotations'
import type { SelectAnnotation, SelectedAnnotation } from '../mosaic/ViewerAnnotations'
import type { ComparisonState } from '../mosaic/types'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import { PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { CompactSlideDetails } from './CompactSlideDetails'
import { DetailNote, nextProjectAction, SlideNote } from './ProjectSlideNote'
import { adjacentReadingStop, readingActionInstance } from './detailReadingOrder'
import type { ProjectReading } from './useProjectReading'

export function ProjectDetailsDock({
  viewer,
  reading,
  sheet,
  layout = sheet ? 'compact' : 'tree',
  browseProjects,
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
  reading: ProjectReading
  sheet?: ProjectDetailsSheet
  layout?: DetailsLayout
  browseProjects?: (opener: HTMLButtonElement) => void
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
  const { stops, nodes, position, navigate, arrival } = reading
  const scrollId = useId()
  const singleSlide = project.media.length === 1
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
  const compact = layout !== 'tree'
  const excerpt = showsReadingExcerpt(layout, sheet)
  const selection = `${project.media[index].id}:${phase}`
  // A visitor can fold the selected drawer without deselecting the image.
  // Any new viewer selection opens its corresponding notes immediately.
  const [folded, setFolded] = useState<{
    selection: string
    level: 'slide' | 'phase'
    arrival: ProjectReading['arrival']
  } | null>(null)
  if (folded && (folded.selection !== selection || annotation || folded.arrival !== arrival)) setFolded(null)
  const pane = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const dock = pane.current
    if (!dock || !arrival || compact) return
    const { destination, focusDetails } = arrival
    const heading = dock.querySelector<HTMLElement>(`[data-reading-heading="${destination.position}"]`)
    if (heading) return revealDockHeading(heading, undefined, focusDetails)
  }, [arrival])
  function readingAction(position: number) {
    const destination = adjacentReadingStop(stops, position, 1)
    if (!destination) return nextProjectAction(viewer, false)
    return (
      <MosaicViewerButton
        action="next-detail"
        instance={readingActionInstance(project.media, stops[position])}
        onClick={() => navigate(destination)}
      />
    )
  }
  const intro = viewer.renderDetailIntro?.(project)
  function sidebarItems() {
    return projectTreeItems(viewer, project, nodes, node => {
      const { slideIndex, scope, note, position } = node
      const media = project.media[slideIndex]
      const current = slideIndex === index
      const action = position === undefined ? undefined : readingAction(position)
      if (note) {
        const copy = viewer.renderAnnotation?.(project, media, scope, note)
        const active = annotation?.mediaId === media.id && annotation.scope === scope && annotation.id === note.id
        return {
          editor: copy?.editor, targetId: copy?.targetId,
          current: active, open: active,
          revealRequest: active ? annotation : undefined,
          openPanel: active && readyAnnotationRequest && annotation.request === readyAnnotationRequest && copy?.openPanel
            ? heading => {
                copy.openPanel?.(heading)
                viewer.finishAnnotationRequest?.(readyAnnotationRequest)
              }
            : undefined,
          onToggle() {
            if (active) clearAnnotation?.()
            else selectAnnotation?.(scope, note, false)
          },
          body: <DetailNote action={action}>
            {copy?.body ?? <PortfolioMarkdown>{note.markdown}</PortfolioMarkdown>}
          </DetailNote>,
        }
      }

      const body = position !== undefined && (
        <SlideNote viewer={viewer} media={media} phase={scope === 'slide' ? 'midpoint' : scope} action={action} />
      )
      if (scope === 'slide') {
        const open = singleSlide || (current && folded?.level !== 'slide')
        return {
          singleSlide, current, open, body,
          onToggle() {
            clearAnnotation?.()
            setFolded(open ? { selection, level: 'slide', arrival } : null)
            if (!current) selectSlide(slideIndex)
          },
        }
      }
      const selected = current && phase === scope
      const open = selected && !folded
      return {
        current: selected, open, body,
        onToggle() {
          clearAnnotation?.()
          setFolded(open ? { selection, level: 'phase', arrival } : null)
          if (!open) selectPhase(scope)
        },
      }
    })
  }
  return (
    <ProjectDetailsFrame
      project={project}
      sheet={sheet}
      layout={layout}
      scrollProps={{
        ref: pane,
        id: scrollId,
        onClickCapture: !compact && viewer.renderDetailTitle ? keepTitleGesture : undefined,
        onDoubleClickCapture: !compact && viewer.renderDetailTitle ? keepTitleGesture : undefined,
        role: 'region',
        'aria-label': 'Project details',
        tabIndex: excerpt ? undefined : 0,
        inert: !expanded,
      }}
      toolbar={sheet?.position === 'full' && (
        <div className="absolute top-(--mosaic-viewer-top) right-(--mosaic-viewer-right) z-3 flex items-center">
          <MosaicViewerToolbar ready={!disabled} browse={browseProjects} action="close-details" close={() => sheet.setPosition('preview')} />
        </div>
      )}
      intro={intro}
      elasticSlideGap={viewer.elasticSlideGap && sheet?.position !== 'full'}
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
      {compact ? (
        <CompactSlideDetails
          viewer={viewer}
          full={sheet?.position === 'full'}
          excerpt={excerpt}
          position={position}
          annotation={annotation}
          readyAnnotationRequest={readyAnnotationRequest}
          stops={stops}
          navigate={navigate}
          pane={pane}
        />
      ) : (
        <DetailTree items={sidebarItems()} branches={viewer.sidebarBranches}
          projectId={singleSlide ? undefined : project.id} />
      )}
    </ProjectDetailsFrame>
  )
}
