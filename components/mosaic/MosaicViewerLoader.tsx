'use client'

import { cn } from '@/lib/cn'
import { useEffect, useState } from 'react'
import { FiveByFive } from '@/components/portfolio/presentation/FiveByFive'
import type { MosaicViewerProps } from './useMosaicViewerTransition'
import { ProjectViewerShell } from './ProjectViewerShell'
import { hasSlideFilmstrip } from './projectSlides'
import { LoadingSlideNavigation } from './SlideNavigationLayout'
import { CompactSlideDetails } from '../one-pager/CompactSlideDetails'
import { activeReadingIndex, detailReadingOrder } from '../one-pager/detailReadingOrder'
import { showsReadingExcerpt, useProjectDetailsLayout } from '../one-pager/ProjectDetailsSheet'
import { ProjectDetailsFrame } from '../one-pager/ProjectDetailsFrame'
import theme from './MosaicTheme.module.css'
import styles from './ExperimentGallery.module.css'
import navigation from './SlideNavigationLayout.module.css'

type ViewerComponent = (typeof import('./MosaicViewer'))['MosaicViewer']
let loadedViewer: ViewerComponent | null = null
let viewerPromise: Promise<ViewerComponent> | null = null

function loadViewer() {
  return (viewerPromise ??= import('./MosaicViewer')
    .then(module => {
      loadedViewer = module.MosaicViewer
      return loadedViewer
    })
    .catch(error => {
      viewerPromise = null
      throw error
    }))
}

export function preloadMosaicViewer() {
  // A failed speculative load can retry when the visitor actually opens a cell.
  void loadViewer().catch(() => {})
}

function LoadingDetails({ viewer }: { viewer: MosaicViewerProps }) {
  const { layout, sheet } = useProjectDetailsLayout(true, viewer.initialDestination?.full)
  const stops = detailReadingOrder(viewer.project.media)
  const phase = viewer.initialDestination?.scope === 'after' ? 'after' : 'before'
  return (
    <ProjectDetailsFrame
      project={viewer.project}
      intro={viewer.renderDetailIntro?.(viewer.project)}
      elasticSlideGap={viewer.elasticSlideGap}
      sheet={sheet}
      layout={layout}
      aria-hidden="true"
      inert
    >
      {layout !== 'tree' ? (
        <CompactSlideDetails
          viewer={viewer}
          full={sheet?.position === 'full'}
          excerpt={showsReadingExcerpt(layout, sheet)}
          position={activeReadingIndex(stops, viewer.index, viewer.project.media[viewer.index], phase)}
          stops={stops}
        />
      ) : null}
    </ProjectDetailsFrame>
  )
}

/** Keep code splitting without React.lazy's first-open Suspense retry delay. */
export function MosaicViewerLoader(props: MosaicViewerProps) {
  const [Viewer, setViewer] = useState<ViewerComponent | null>(
    () => loadedViewer,
  )
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)

  useEffect(() => {
    if (Viewer) return
    let active = true
    void loadViewer().then(
      component => {
        if (active) setViewer(() => component)
      },
      error => {
        if (active) setFailure({ error })
      },
    )
    return () => {
      active = false
    }
  }, [Viewer])

  // Preserve the route error boundary for a failed requested load.
  if (failure) throw failure.error
  if (Viewer) return <Viewer {...props} />
  if (props.directPortal) return null // The initial page loader already covers the viewer.
  const filmstrip = hasSlideFilmstrip(props) && (
    <LoadingSlideNavigation media={props.project.media} index={props.index} />
  )
  const stage = (
    <div className={cn(styles.loadingStage, 'absolute grid place-items-center')}>
      <FiveByFive variant="snake" className={styles.loadingIndicator} />
    </div>
  )
  return (
    <div
      className={cn(
        styles.loading,
        'fixed inset-0 grid place-items-center text-portfolio-accent-decoration',
        (props.dockedDetails || filmstrip) && theme.scope,
        filmstrip && navigation.withNavigation,
      )}
      style={props.project.viewerAccentStyle ?? props.project.accentStyle}
      role="status"
      aria-label="Opening image gallery"
    >
      {props.dockedDetails ? (
        <ProjectViewerShell
          expanded
          details={props.origin ? null : <LoadingDetails viewer={props} />}
          filmstrip={filmstrip}
        >
          {stage}
        </ProjectViewerShell>
      ) : (
        <>{stage}{filmstrip}</>
      )}
    </div>
  )
}
