'use client'

import { cn } from '@/lib/cn'
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { usePathname } from 'next/navigation'
import { FiveByFive } from '../portfolio/presentation/FiveByFive'
import { ProjectTreeDialog, type ProjectDestination, type ProjectMenu } from '../one-pager/ProjectSwitcher'
import { ActionScope } from '../one-pager/ActionScope'
import { observeInitialViewport, rememberHomepageScroll } from '../one-pager/initialViewport'
import styles from './ExperimentGallery.module.css'
import { MosaicViewerLoader, preloadMosaicViewer } from './MosaicViewerLoader'
import { mosaicUrl, readMosaicLocation, writeMosaicLocation } from './routing'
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
  switched?: boolean
  initialComparisonValue?: number
  annotation?: AnnotationLocation
  destination?: ProjectDestination
}

export type ExperimentGalleryContext = {
  browseProjects?: (button: HTMLButtonElement) => void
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
  | 'dividerRestingTilt'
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
  const [menu, setMenu] = useState<ProjectMenu | null>(null)
  const dismissMenu = useCallback(() => setMenu(null), [])
  const [loading, setLoading] = useState(Boolean(panelLoading || session))
  const [openedProject, setOpenedProject] = useState<string>()
  const [directPortal, setDirectPortal] = useState<HTMLDivElement | null>(null)
  const { visitedProjects, markVisited } = useVisitedProjects()
  useMosaicDevIndicatorHidden(loading || session !== null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const [restoreKeyboardFocus, setRestoreKeyboardFocus] = useState(true)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const switchRef = useRef<{ transition: ViewTransition; ready: () => void } | null>(null)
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
  const switchingProject = Boolean(session?.switched && session.open && openedProject !== projectId)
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

  // The menu can jump straight from the intro to any project. Warm the small
  // viewer chunk after hydration without waiting for the first cover.
  useEffect(() => {
    preloadMosaicViewer()
  }, [])

  const stopSwitch = useCallback(() => {
    switchRef.current?.transition.skipTransition()
    switchRef.current?.ready()
    switchRef.current = null
  }, [])
  useLayoutEffect(() => stopSwitch, [stopSwitch])
  useLayoutEffect(() => {
    if (!session?.switched) return
    if (!session.open) {
      // Back can restore the scroll position of the original project.
      if (mainRef.current) prepareRouteProject?.(session.project, mainRef.current)
    } else if (openedProject === session.project.id) {
      switchRef.current?.ready()
      if (restoreKeyboardFocus) {
        document.querySelector<HTMLElement>('[data-project-launcher]')?.focus({ preventScroll: true })
      }
    }
  }, [session?.switched, session?.open, session?.project, openedProject, prepareRouteProject, restoreKeyboardFocus])

  const syncLocation = useCallback(() => {
    setMenu(null)
    stopSwitch()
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
            switched: current?.project.id === location.project.id && current.switched,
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
  }, [galleryTitle, loading, prepareRouteProject, stopSwitch])

  useEffect(() => {
    // The initial session came from the canonical route during render.
    window.addEventListener('popstate', syncLocation)
    return () => window.removeEventListener('popstate', syncLocation)
  }, [syncLocation])

  useLayoutEffect(() => {
    if (session || menu || !restoreFocusRef.current) return
    const target = restoreFocusRef.current
    // A cold direct link can close before packing/media readiness releases the
    // tile's inert state. Restore only after both the tile and portal are ready.
    const restore = () => {
      if (target.closest('[inert]')) return
      observer.disconnect()
      restoreMosaicFocus(target)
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
  }, [session, menu])

  const open = useCallback((
    project: MosaicProject,
    origin: MosaicOrigin | null,
    trigger: HTMLElement,
    initialComparisonValue?: number,
    annotation?: AnnotationLocation,
  ) => {
    if (sessionRef.current) return
    // A tabbable section can activate its media button while retaining focus.
    const focusTarget = trigger.closest<HTMLElement>('[tabindex="0"]:focus-visible') ?? trigger
    setRestoreKeyboardFocus(focusTarget.matches(':focus-visible'))
    if (origin) holdMosaicSource(trigger, origin.pose?.transform)
    triggerRef.current = focusTarget
    writeMosaicLocation(project, 'open')
    setSession({
      project,
      origin,
      mediaId: annotation?.mediaId ?? project.media[0].id,
      annotation,
      open: true,
      initialComparisonValue,
    })
  }, [])

  function switchProject(project: MosaicProject, destination: ProjectDestination, keyboard: boolean) {
    if ((session && !session.open) || session?.project.id === project.id || !project.media.length) return
    const main = mainRef.current
    const card = main?.querySelector<HTMLElement>(`[data-mosaic-project="${CSS.escape(project.slug)}"]`)
    if (!main || !card) return
    stopSwitch()
    const showProject = () => {
      triggerRef.current = keyboard ? card.closest<HTMLElement>('[data-one-pager-project]') ?? card : card
      setRestoreKeyboardFocus(keyboard)
      prepareRouteProject?.(project, main)
      writeMosaicLocation(project, session ? 'switch' : 'open')
      setOpenedProject(undefined)
      setSession({
        project, mediaId: destination.mediaId, destination, open: true, origin: null,
        direct: session?.direct, switched: true,
      })
    }
    if (menu || !document.startViewTransition) {
      showProject()
      return
    }

    // Only Next Project needs a snapshot. Menu navigation has its own opaque cover.
    let ready!: () => void
    const opened = new Promise<void>(resolve => { ready = resolve })
    const transition = document.startViewTransition(() => {
      if (switchRef.current?.transition !== transition) return
      showProject()
      return opened
    })
    switchRef.current = { transition, ready }
    void transition.ready.catch(() => {}) // Back can skip the crossfade before it starts.
    void transition.finished.finally(() => {
      if (switchRef.current?.transition === transition) switchRef.current = null
    })
  }

  const openAnnotation = useCallback((project: MosaicProject, location: AnnotationLocation) => {
    const slide = project.media.find(item => item.id === location.mediaId)
    if (!slide?.annotations?.[location.scope]?.some(note => note.id === location.noteId)) return
    if (sessionRef.current) {
      setSession(current => current?.open && current.project.id === project.id
        ? { ...current, mediaId: slide.id, annotation: location }
        : current)
      return
    }
    const main = mainRef.current
    const card = main?.querySelector<HTMLElement>(`[data-mosaic-project="${CSS.escape(project.slug)}"]`)
    if (!main || !card) return
    prepareRouteProject?.(project, main)
    open(project, null, card, undefined, location)
  }, [open, prepareRouteProject])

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
    // Leave pointer-opened cards unfocused. Focusing just to blur the card
    // also activates its keyboard treatment during the return handoff.
    restoreFocusRef.current = restoreKeyboardFocus ? trigger ?? null : null
    setOpenedProject(undefined)
    setSession(null)
  }

  // Prepare the return pose under the opaque viewer. An interrupted opening
  // can reverse before the viewer reports that it covers the page.
  const returning = session && (!session.open || openedProject === projectId)
  // The background only needs the project and playback state. Starting the
  // exit or navigating slides shouldn't render the entire gallery again.
  const playbackPaused = session !== null || menu !== null
  const gallery = useMemo<ExperimentGalleryContext>(() => ({
    open, openAnnotation, playbackPaused,
    browseProjects: viewerOptions.dockedDetails ? opener => setMenu({ opener }) : undefined,
    viewerProjectId: projectId ?? null, visitedProjects,
  }), [open, openAnnotation, playbackPaused, viewerOptions.dockedDetails, projectId, visitedProjects])
  const projectNavigation = viewerOptions.dockedDetails
    ? { projects, select: switchProject, browse: setMenu }
    : undefined
  return (
    // Keep our inert main inside a stable wrapper: the lightbox owns inert on
    // body children and must not capture/restore our temporary main state.
    <div
      data-mosaic-root
      data-project-switch={session?.switched || undefined}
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
      <GalleryContext.Provider value={gallery}>
        <main
          ref={mainRef}
          className={className}
          aria-busy={loading || undefined}
          inert={loading || session !== null}
          aria-hidden={session !== null || undefined}
          data-viewer-returning={returning || undefined}
          data-viewer-return-focus={(returning && restoreKeyboardFocus) || undefined}
          aria-label="Aaron Wright’s visual portfolio"
        >
          {children}
          {!session ? toolbar : null}
        </main>
        {/* The keyed viewer unmounts during a switch. Keep its menu and scroll
            position outside both the viewer and the inert homepage. */}
        {menu && projectNavigation && createPortal(
          <ActionScope.Provider value={menu.active?.project.id}>
            <ProjectTreeDialog
              {...menu}
              navigation={projectNavigation}
              sidebarBranches={viewerOptions.sidebarBranches}
              renderDetailTitle={viewerOptions.renderDetailTitle}
              switching={menu.active?.project.id === projectId ? undefined : switchingProject ? 'loading' : 'ready'}
              dismiss={dismissMenu}
            />
          </ActionScope.Provider>,
          document.body,
        )}
        {switchingProject && (
          <div aria-hidden="true" className={cn(styles.switchBackdrop, 'fixed inset-0 bg-portfolio-surface')} />
        )}
        {session?.direct && <div className={cn(styles.directPortal, 'relative')} ref={setDirectPortal} inert={loading} />}
        {session && activeProject && (!session.direct || (directPortal && !panelLoading)) ? (
          <ActionScope.Provider value={session.project.id}>
            <MosaicViewerLoader
              key={session.project.id}
              project={activeProject}
              initialComparisonValue={session.initialComparisonValue}
              initialDestination={session.destination}
              annotationRequest={session.annotation}
              finishAnnotationRequest={request => setSession(current =>
                current?.annotation === request ? { ...current, annotation: undefined } : current)}
              {...viewerOptions}
              projectNavigation={projectNavigation}
              switchingProject={switchingProject}
              directPortal={session.direct ? directPortal ?? undefined : undefined}
              index={activeIndex}
              open={session.open}
              origin={activeProject.media[0].id === session.project.media[0].id ? session.origin : null}
              onIndexChange={changeSlide}
              onRequestClose={requestClose}
              onOpened={() => {
                if (!session.mediaId) changeSlide(activeIndex)
                markVisited(session.project.id)
                setOpenedProject(session.project.id)
              }}
              onExited={exited}
            />
          </ActionScope.Provider>
        ) : null}
      </GalleryContext.Provider>
    </div>
  )
}
