'use client'

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  ExperimentGallery,
  useExperimentGallery,
} from '../mosaic/ExperimentGallery'
import type { MosaicProject } from '../mosaic/types'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import { GalleryCard } from '../gallery/GalleryCard'
import {
  galleryMediaActive,
  galleryPresets,
  type GalleryMediaMode,
  type GallerySettings,
} from '../gallery/settings'
import { useGalleryOpening } from '../gallery/useGalleryOpening'
import { PortfolioLogoMark } from '../portfolio/presentation/PortfolioLogoMark'
import {
  PortfolioAboutLinks,
  PortfolioAboutName,
  PortfolioAboutHeadline,
  PortfolioProfessionalTitle,
  PortfolioBiography,
} from '../portfolio/presentation/PortfolioAboutContent'
import { onePagerGroups, positionOnePagerProject } from './projects'
import { onePagerTheme } from './themes'
import { observeOnePagerTheme } from './scrollTheme'
import {
  activeOnePagerIndex,
  observeOnePagerViewport,
  type ViewportSelection,
} from './viewport'
import styles from './OnePager.module.css'

export type OnePagerProps = {
  projects: MosaicProject[]
  galleryTitle: string
  biography: string
}

export function OnePagerIntro({ biography }: { biography: string }) {
  return (
    <header className={styles.intro}>
      <div
        className={styles.heroTrack}
        data-one-pager-hero
      >
        <div className={styles.heroSurface}>
          <div
            className={styles.identity}
            data-one-pager-hero-content
          >
            <PortfolioLogoMark className={styles.logo} />
            <PortfolioAboutName
              as="h1"
              className={styles.name}
            />
            <PortfolioProfessionalTitle className={styles.role} />
          </div>
        </div>
      </div>
      <PortfolioAboutHeadline
        as="p"
        className={styles.headline}
        headline="20+ years of"
        purpose="user research, product design, rapid prototyping, architecting, developing, and iterating."
      />
      <div className={styles.biography}>
        <PortfolioBiography markdown={biography}>
          <div className={styles.links}>
            <PortfolioAboutLinks compact />
          </div>
        </PortfolioBiography>
      </div>
    </header>
  )
}

function OnePagerRows({
  projects,
  mode,
  settings,
  preparing,
  onPreparingChange,
}: {
  projects: MosaicProject[]
  mode: GalleryMediaMode
  settings: GallerySettings
  preparing: string | null
  onPreparingChange: (id: string | null) => void
}) {
  const { playbackPaused, viewerProjectId, visitedProjects } =
    useExperimentGallery()
  const root = useRef<HTMLElement>(null)
  const [viewport, setViewport] = useState<ViewportSelection>({
    center: null,
    visible: [],
  })
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const locked = playbackPaused || preparing !== null
  const { openCard } = useGalleryOpening(locked, onPreparingChange)
  const entries = new Map(
    projects.map((project, index) => [project.id, { project, index }]),
  )
  const visibleIndices = new Set(viewport.visible)
  const visitedIds = new Set(visitedProjects)
  const active = activeOnePagerIndex(viewport.center, hovered, focused)
  const emphasis = locked ? null : (focused ?? hovered)
  useEffect(() => {
    if (root.current) return observeOnePagerViewport(root.current, setViewport)
  }, [])
  return (
    <section
      ref={root}
      className={styles.projects}
      aria-labelledby="one-pager-projects-title"
    >
      <h2
        id="one-pager-projects-title"
        className={styles.projectsTitle}
      >
        Recent Projects
      </h2>
      {onePagerGroups.flatMap(group =>
        group.projects.map(id => {
          const entry = entries.get(id)
          if (!entry) return null
          const { project, index } = entry
          const summaryId = `one-pager-${id}-summary`
          const titleId = `one-pager-${id}-title`
          const visible = visibleIndices.has(index)
          const theme = onePagerTheme(id)
          return (
            <section
              key={id}
              className={styles.project}
              style={
                {
                  '--one-pager-project-text': theme.text,
                  '--one-pager-project-muted': theme.muted,
                } as CSSProperties
              }
              data-one-pager-project={id}
              data-caption-side={index % 2 === 0 ? 'right' : 'left'}
              aria-labelledby={titleId}
            >
              <div className={styles.caption}>
                <header className={styles.projectHeading}>
                  <h3
                    id={titleId}
                    className={styles.projectTitle}
                  >
                    {project.title}
                  </h3>
                  <p className={styles.projectType}>{group.title}</p>
                </header>
                <p id={summaryId}>{project.summary}</p>
              </div>
              <div className={styles.media}>
                <GalleryCard
                  project={project}
                  index={index}
                  angle={-settings.angle}
                  captionId={summaryId}
                  scrollAxis="vertical"
                  sizing="square"
                  emphasized={index === emphasis}
                  dimmed={emphasis !== null && index !== emphasis}
                  flat={project.id === (preparing ?? viewerProjectId)}
                  interactive={!locked}
                  active={galleryMediaActive(
                    mode,
                    visible,
                    index,
                    active ?? -1,
                  )}
                  paused={locked || !visible}
                  visited={visitedIds.has(project.id)}
                  onHover={setHovered}
                  onFocus={setFocused}
                  onOpen={openCard}
                />
              </div>
            </section>
          )
        }),
      )}
    </section>
  )
}

export function OnePager({
  projects,
  galleryTitle,
  biography,
  mode = 'stills',
  settings = galleryPresets.straight.settings,
  toolbar,
  viewerTools,
  renderNote,
}: OnePagerProps & {
  mode?: GalleryMediaMode
  settings?: GallerySettings
  toolbar?: ReactNode
  viewerTools?: MosaicViewerProps['viewerTools']
  renderNote?: MosaicViewerProps['renderNote']
}) {
  const [preparing, setPreparing] = useState<string | null>(null)
  const surface = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (surface.current) return observeOnePagerTheme(surface.current)
  }, [])
  return (
    <div
      ref={surface}
      className={styles.surface}
      style={
        {
          '--gallery-thickness': `${settings.thickness}px`,
          '--gallery-tilt': `${settings.tilt}deg`,
          '--gallery-hover-scale': settings.hoverScale,
          '--gallery-inactive-opacity': settings.inactiveOpacity,
        } as CSSProperties
      }
    >
      <ExperimentGallery
        projects={projects}
        basePath="/one-pager"
        galleryTitle={galleryTitle}
        className={styles.page}
        showLogo={false}
        prepareRouteProject={positionOnePagerProject}
        toolbar={preparing === null ? toolbar : undefined}
        viewerTools={viewerTools}
        renderNote={renderNote}
        projectSlides
        notesPresentation="gallery"
      >
        <OnePagerIntro biography={biography} />
        <OnePagerRows
          projects={projects}
          mode={mode}
          settings={settings}
          preparing={preparing}
          onPreparingChange={setPreparing}
        />
      </ExperimentGallery>
    </div>
  )
}
