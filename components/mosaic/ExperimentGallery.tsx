'use client'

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
import { MosaicViewerLoader, preloadMosaicViewer } from './MosaicViewerLoader'
import { mosaicUrl, readMosaicLocation } from './routing'
import type { MosaicOrigin, MosaicProject } from './types'
import theme from './MosaicTheme.module.css'
import { holdMosaicSource, restoreMosaicFocus } from './sourceVisual'
import { useMosaicDevIndicatorHidden } from './useMosaicDevIndicatorHidden'
import { useVisitedProjects } from './useVisitedProjects'
import { mosaicFont } from '@/lib/mosaicFonts'
import type { MosaicViewerProps } from './useMosaicViewerTransition'

type Session = {
  project: MosaicProject
  index: number
  origin: MosaicOrigin | null
  open: boolean
  initialComparisonValue?: number
}

export type ExperimentGalleryContext = {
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
  ...viewerOptions
}: Pick<
  MosaicViewerProps,
  | 'viewerTools'
  | 'renderNote'
  | 'renderDetailIntro'
  | 'renderDetailTitle'
  | 'dockedDetails'
  | 'projectSlides'
  | 'notesPresentation'
  | 'comparisonTilt'
  | 'dividerAngle'
  | 'dividerHitboxWidth'
  | 'phaseTransitionSeconds'
  | 'openingRevealSeconds'
> & {
  projects: MosaicProject[]
  galleryTitle: string
  className: string
  children: ReactNode
  toolbar?: ReactNode
  prepareRouteProject?: (project: MosaicProject, root: HTMLElement) => void
}) {
  const [session, setSession] = useState<Session | null>(null)
  const { visitedProjects, markVisited } = useVisitedProjects()
  useMosaicDevIndicatorHidden(session !== null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const restoreKeyboardFocusRef = useRef(true)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const sessionRef = useRef(session)
  useLayoutEffect(() => {
    sessionRef.current = session
  }, [session])
  const projectsRef = useRef(projects)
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
            ...location,
            // Reversing an unfinished close restores that live session; a new
            // session (including Forward after exit) always starts at zero.
            index:
              current?.project.id === location.project.id ? current.index : 0,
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
  }, [galleryTitle, prepareRouteProject])

  useEffect(() => {
    // Hydrate URL-owned state, then keep browser Back/Forward authoritative.
    // react-doctor-disable-next-line react-hooks-js/set-state-in-effect
    syncLocation()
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
  ) {
    if (session) return
    restoreKeyboardFocusRef.current = trigger.matches(':focus-visible')
    if (origin) holdMosaicSource(trigger)
    triggerRef.current = trigger
    window.history.pushState(
      { ...window.history.state, mosaicViewer: '/work' },
      '',
      mosaicUrl(project, window.location.search),
    )
    document.title = project.pageTitle ?? project.title
    setSession({
      project,
      origin,
      index: 0,
      open: true,
      initialComparisonValue,
    })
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
    if (!session?.open || index === session.index) return
    setSession(current => (current ? { ...current, index } : null))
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
      <main
        ref={mainRef}
        className={className}
        inert={session !== null}
        data-interactive-pop="off"
        aria-label="Aaron Wright’s visual portfolio"
      >
        <GalleryContext.Provider
          value={{
            open,
            playbackPaused: session !== null,
            viewerProjectId: session?.project.id ?? null,
            visitedProjects,
          }}
        >
          {children}
          {!session ? toolbar : null}
        </GalleryContext.Provider>
      </main>
      {session ? (
        <MosaicViewerLoader
          key={session.project.id}
          project={
            projects.find(project => project.id === session.project.id) ??
            session.project
          }
          initialComparisonValue={session.initialComparisonValue}
          {...viewerOptions}
          index={session.index}
          open={session.open}
          origin={session.origin}
          onIndexChange={changeSlide}
          onRequestClose={requestClose}
          onOpened={() => markVisited(session.project.id)}
          onExited={exited}
        />
      ) : null}
    </div>
  )
}
