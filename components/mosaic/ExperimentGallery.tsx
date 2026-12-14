'use client'

import { cn } from '@/lib/cn'
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { usePathname } from 'next/navigation'
import { FiveByFive } from '../portfolio/presentation/FiveByFive'
import { ActionScope } from '../one-pager/ActionScope'
import { observeInitialViewport, rememberHomepageScroll } from '../one-pager/initialViewport'
import styles from './ExperimentGallery.module.css'
import { MosaicViewerLoader, preloadMosaicViewer } from './MosaicViewerLoader'
import { mosaicUrl, readMosaicLocation } from './routing'
import type { MosaicOrigin, MosaicProject } from './types'
import type { AnnotationLocation } from './annotations'
import theme from './MosaicTheme.module.css'
import { holdMosaicSource, releaseMosaicSource, restoreMosaicFocus } from './sourceVisual'
import { useMosaicDevIndicatorHidden } from './useMosaicDevIndicatorHidden'
import { useVisitedProjects } from './useVisitedProjects'
import { mosaicFont } from '@/lib/mosaicFonts'
import type { MosaicViewerProps } from './useMosaicViewerTransition'

type Session = {
  project: MosaicProject
  mediaId?: string
  origin: MosaicOrigin | null
  open: boolean
  direct?: boolean
  initialComparisonValue?: number
  annotation?: AnnotationLocation
}

export type ExperimentGalleryContext = {
  openAnnotation: (project: MosaicProject, location: AnnotationLocation) => void
  open: (
    project: MosaicProject,
    origin: MosaicOrigin | null,
    trigger: HTMLElement,
    initialComparisonValue?: number,
  ) => void
  playbackPaused: boolean
  viewerProjectId: string | null
  visitedProjects: readonly string[]
}

const GalleryContext = createContext<ExperimentGalleryContext | null>(null)

export function useExperimentGallery() {
  const context = useContext(GalleryContext)
  if (!context) {
    throw new Error(
      'useExperimentGallery must be used within ExperimentGallery',
    )
  }
  return context
}

export function ExperimentGallery({
  projects,
  galleryTitle,
  className,
  children,
  toolbar,
  prepareRouteProject,
  panelLoading,
  ...viewerOptions
}: Pick<
  MosaicViewerProps,
  | 'viewerTools'
  | 'renderNote'
  | 'renderAnnotation'
  | 'renderDetailIntro'
  | 'renderDetailTitle'
  | 'dockedDetails'
  | 'projectSlides'
  | 'notesPresentation'
  | 'comparisonTilt'
  | 'dividerFade'
  | 'dividerAngle'
  | 'dividerHitboxWidth'
  | 'phaseTransitionSeconds'
  | 'openingRevealSeconds'
  | 'elasticSlideGap'
  | 'sidebarBranches'
> & {
  projects: MosaicProject[]
  galleryTitle: string
  className: string
  children: ReactNode
  toolbar?: ReactNode
  panelLoading?: boolean
  prepareRouteProject?: (project: MosaicProject, root: HTMLElement) => void
}) {
  const pathname = usePathname()
  const [session, setSession] = useState<Session | null>(() => {
    const location = readMosaicLocation(pathname ?? '/', projects)
    return location && { project: location.project, origin: null, open: true, direct: true }
  })
  const [loading, setLoading] = useState(Boolean(panelLoading || session))
  const [openedProject, setOpenedProject] = useState<string>()
  const [directPortal, setDirectPortal] = useState<HTMLDivElement | null>(null)
  const { visitedProjects, markVisited } = useVisitedProjects()
  useMosaicDevIndicatorHidden(loading || session !== null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const restoreKeyboardFocusRef = useRef(true)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const sessionRef = useRef(session)
  useLayoutEffect(() => {
    sessionRef.current = session
  }, [session])
  const initialPosition = useRef(session?.project)
  useLayoutEffect(() => {
    if (!panelLoading && initialPosition.current && mainRef.current) {
      prepareRouteProject?.(initialPosition.current, mainRef.current)
      initialPosition.current = undefined
    }
  }, [panelLoading, prepareRouteProject])

  const projectId = session?.project.id
  const activeProject = session && (projects.find(project => project.id === projectId) ?? session.project)
  // Direct links follow the restored cover until opening. After that a sort
  // moves the selected slide without changing what the visitor is viewing.
  const activeIndex = activeProject && session?.mediaId
    ? Math.max(0, activeProject.media.findIndex(slide => slide.id === session.mediaId))
    : 0
  useEffect(() => {
    if (panelLoading !== undefined && !loading && !projectId) return rememberHomepageScroll()
  }, [panelLoading, loading, projectId])
  useEffect(() => {
    if (!loading || panelLoading || !mainRef.current) return
    if (projectId && (openedProject !== projectId || !session?.open)) return
    return observeInitialViewport(mainRef.current, !projectId, () => setLoading(false))
  }, [loading, panelLoading, projectId, openedProject, session?.open])
  useLayoutEffect(() => {
    if (!loading && directPortal) {
      directPortal.querySelector<HTMLElement>('.yarl__container')?.focus({ preventScroll: true })
    }
  }, [loading, directPortal])
  const projectsRef = useRef(projects)
  const openingSweep = session?.origin?.openingSweep
  const sourceSlug = session?.project.slug
  useLayoutEffect(() => {
    if (!sourceSlug) return
    const tile = mainRef.current?.querySelector<HTMLElement>(
      `[data-mosaic-project="${CSS.escape(sourceSlug)}"]`,
    )
    return () => {
      openingSweep?.cancel()
      releaseMosaicSource(tile ?? null)
    }
  }, [sourceSlug, openingSweep])
  useLayoutEffect(() => {
    projectsRef.current = projects
  }, [projects])

  useEffect(() => {
    preloadMosaicViewer()
  }, [])

  const syncLocation = useCallback(() => {
    const location = readMosaicLocation(
      window.location.pathname,
      projectsRef.current,
    )
    // Position document-scrolling layouts before the viewer locks scrolling or
    // measures its source. Reversing the same session never moves the page.
    if (location && location.project.id !== sessionRef.current?.project.id) {
      triggerRef.current = null
      if (mainRef.current)
        prepareRouteProject?.(location.project, mainRef.current)
    }
    document.title = location?.project.pageTitle ?? galleryTitle
    setSession(current =>
      location
        ? {
            project: location.project,
            direct: current?.project.id === location.project.id ? current.direct : loading,
            // Reversing an unfinished close restores that live session; a new
            // session (including Forward after exit) always starts at zero.
            mediaId: current?.project.id === location.project.id
              ? current.mediaId : location.project.media[0].id,
            origin:
              current?.project.id === location.project.id
                ? current.origin
                : null,
            open: true,
            initialComparisonValue:
              current?.project.id === location.project.id
                ? current.initialComparisonValue
                : undefined,
          }
        : current
          ? { ...current, open: false }
          : null,
    )
  }, [galleryTitle, loading, prepareRouteProject])

  useEffect(() => {
    // The initial session came from the canonical route during render.
    window.addEventListener('popstate', syncLocation)
    return () => window.removeEventListener('popstate', syncLocation)
  }, [syncLocation])

  useEffect(() => {
    if (session || !restoreFocusRef.current) return
    const target = restoreFocusRef.current
    // A cold direct link can close before packing/media readiness releases the
    // tile's inert state. Restore only after both the tile and portal are ready.
    const restore = () => {
      if (target.closest('[inert]')) return
      observer.disconnect()
      restoreMosaicFocus(target)
      if (!restoreKeyboardFocusRef.current) target.blur()
      restoreFocusRef.current = null
    }
    const observer = new MutationObserver(restore)
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['inert'],
    })
    restore()
    return () => observer.disconnect()
  }, [session])

  function open(
    project: MosaicProject,
    origin: MosaicOrigin | null,
    trigger: HTMLElement,
    initialComparisonValue?: number,
    annotation?: AnnotationLocation,
  ) {
    if (session) return
    // A tabbable section can activate its media button while retaining focus.
    const focusTarget = trigger.closest<HTMLElement>('[tabindex="0"]:focus-visible') ?? trigger
    restoreKeyboardFocusRef.current = focusTarget.matches(':focus-visible')
    if (origin) holdMosaicSource(trigger, origin.pose?.transform)
    triggerRef.current = focusTarget
    window.history.pushState(
      { ...window.history.state, mosaicViewer: '/work' },
      '',
      mosaicUrl(project, window.location.search),
    )
    document.title = project.pageTitle ?? project.title
    setSession({
      project,
      origin,
      mediaId: annotation?.mediaId ?? project.media[0].id,
      annotation,
      open: true,
      initialComparisonValue,
    })
  }

  function openAnnotation(project: MosaicProject, location: AnnotationLocation) {
    const slide = project.media.find(item => item.id === location.mediaId)
    if (!slide?.annotations?.[location.scope]?.some(note => note.id === location.noteId)) return
    if (session) {
      if (session.open && session.project.id === project.id) setSession({ ...session, mediaId: slide.id, annotation: location })
      return
    }
    const main = mainRef.current
    const card = main?.querySelector<HTMLElement>(`[data-mosaic-project="${CSS.escape(project.slug)}"]`)
    if (!main || !card) return
    prepareRouteProject?.(project, main)
    open(project, null, card, undefined, location)
  }

  const requestClose = useCallback(() => {
    if (window.history.state?.mosaicViewer === '/work') window.history.back()
    else {
      window.history.replaceState(
        window.history.state,
        '',
        mosaicUrl(undefined, window.location.search),
      )
      syncLocation()
    }
  }, [syncLocation])

  function changeSlide(index: number) {
    const mediaId = activeProject?.media[index]?.id
    if (!session?.open || !mediaId || mediaId === session.mediaId) return
    setSession(current => (current ? { ...current, mediaId, annotation: undefined } : null))
  }

  function exited() {
    if (session?.open) return
    const trigger =
      triggerRef.current ??
      mainRef.current?.querySelector<HTMLButtonElement>(
        `[data-mosaic-project="${session?.project.slug}"]`,
      )
    restoreFocusRef.current = trigger ?? null
    setSession(null)
  }

  return (
    // Keep our inert main inside a stable wrapper: the lightbox owns inert on
    // body children and must not capture/restore our temporary main state.
    <div
      data-mosaic-root
      className={`${theme.scope} ${mosaicFont.className}`}
    >
      {loading && (
        <div
          className={cn(styles.initialLoader, 'fixed inset-0 grid place-items-center text-portfolio-accent-decoration')}
          style={session?.project.viewerAccentStyle}
          data-portfolio-loading=""
          role="status"
          aria-label="Loading portfolio"
        >
          <FiveByFive variant="snake" />
        </div>
      )}
      <GalleryContext.Provider value={{
        open, openAnnotation, playbackPaused: session !== null,
        viewerProjectId: session?.project.id ?? null, visitedProjects,
      }}>
        <main
          ref={mainRef}
          className={className}
          aria-busy={loading || undefined}
          inert={loading || session !== null}
          aria-hidden={session !== null || undefined}
          data-viewer-returning={session?.open === false || undefined}
          data-interactive-pop="off"
          aria-label="Aaron Wright’s visual portfolio"
        >
          {children}
          {!session ? toolbar : null}
        </main>
        {session?.direct && <div className={cn(styles.directPortal, 'relative')} ref={setDirectPortal} inert={loading} />}
        {session && activeProject && (!session.direct || (directPortal && !panelLoading)) ? (
          <ActionScope.Provider value={session.project.id}>
            <MosaicViewerLoader
              key={session.project.id}
              project={activeProject}
              initialComparisonValue={session.initialComparisonValue}
              annotationRequest={session.annotation}
              finishAnnotationRequest={request => setSession(current =>
                current?.annotation === request ? { ...current, annotation: undefined } : current)}
              {...viewerOptions}
              directPortal={session.direct ? directPortal ?? undefined : undefined}
              index={activeIndex}
              open={session.open}
              origin={activeProject.media[0].id === session.project.media[0].id ? session.origin : null}
              onIndexChange={changeSlide}
              onRequestClose={requestClose}
              onOpened={() => {
                if (!session.mediaId) changeSlide(activeIndex)
                markVisited(session.project.id)
                if (loading) setOpenedProject(session.project.id)
              }}
              onExited={exited}
            />
          </ActionScope.Provider>
        ) : null}
      </GalleryContext.Provider>
    </div>
  )
}
