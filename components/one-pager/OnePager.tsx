'use client'

import {
  useEffect,
  useLayoutEffect,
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
  defaultCardSettings,
  defaultPhaseTransitionSeconds,
  redesignHoverRamp,
  type GalleryMediaMode,
  type GallerySettings,
} from '../gallery/settings'
import { useGalleryOpening } from '../gallery/useGalleryOpening'
import { PortfolioLogoMark } from '../portfolio/presentation/PortfolioLogoMark'
import {
  PortfolioAboutLinks,
  PortfolioAboutName,
  PortfolioProfessionalTitle,
  PortfolioBiography,
} from '../portfolio/presentation/PortfolioAboutContent'
import { onePagerGroups, positionOnePagerProject } from './projects'
import { PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { DisplayModeControl } from './DisplayModeControl'
import { ProjectCaption, type ProjectCaptionContent } from './ProjectCaption'
import { introHeadline } from './introCopy'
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

type RenderCaption = (
  project: MosaicProject,
  group: (typeof onePagerGroups)[number],
) => ProjectCaptionContent

export function OnePagerIntro({
  biography,
  headlineEditor,
}: {
  biography: string
  headlineEditor?: ReactNode
}) {
  return (
    <header
      id="about"
      className={styles.intro}
    >
      <div className={styles.heroColumn}>
        <div
          className={styles.hero}
          data-one-pager-hero
        >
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
      <div className={styles.headline}>
        {headlineEditor ?? (
          <PortfolioMarkdown>{introHeadline}</PortfolioMarkdown>
        )}
      </div>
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
  renderCaption,
}: {
  projects: MosaicProject[]
  mode: GalleryMediaMode
  settings: GallerySettings
  preparing: string | null
  onPreparingChange: (id: string | null) => void
  renderCaption?: RenderCaption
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
  const ramp = redesignHoverRamp(settings.hoverRamp, settings.hoverCycle)
  useEffect(() => {
    if (root.current) return observeOnePagerViewport(root.current, setViewport)
  }, [])
  return (
    <section
      ref={root}
      className={styles.projects}
      data-redesign-hover={
        (settings.redesignHoverAnimation && settings.hoverTravel > 0 && !locked) || undefined
      }
      style={
        {
          '--comparison-divider-fade': `${settings.dividerFade}px`,
          '--redesign-hover-travel': `${settings.hoverTravel}%`,
          '--redesign-hover-cycle': `${settings.hoverCycle}s`,
          '--redesign-hover-ramp': `${settings.hoverRamp}s`,
          '--redesign-hover-ramp-down': `${settings.hoverRampDown}s`,
          '--redesign-ramp-end': ramp.endPhase,
          '--redesign-ramp-easing': ramp.easing,
          '--redesign-hover-tilt': `${settings.hoverTilt}deg`,
        } as CSSProperties
      }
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
          const caption = renderCaption?.(project, group)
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
                  ...project.accentStyle,
                  '--one-pager-project-text': theme.text,
                  '--one-pager-project-light': theme.background,
                  '--one-pager-project-muted': theme.muted,
                } as CSSProperties
              }
              data-one-pager-project={id}
              data-viewer-source={id === viewerProjectId || undefined}
              data-caption-side={index % 2 === 0 ? 'right' : 'left'}
              aria-labelledby={titleId}
            >
              <div className={styles.caption}>
                <ProjectCaption
                  project={project}
                  category={group.title}
                  content={caption}
                  heading="h3"
                  titleId={titleId}
                  summaryId={summaryId}
                />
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
  settings = defaultCardSettings,
  dividerAngle,
  dividerHitboxWidth,
  phaseTransitionSeconds = defaultPhaseTransitionSeconds,
  openingRevealSeconds,
  toolbar,
  viewerTools,
  renderNote,
  renderDetailTitle,
  renderCaption,
  headlineEditor,
}: OnePagerProps & {
  mode?: GalleryMediaMode
  settings?: GallerySettings
  dividerAngle?: number
  dividerHitboxWidth?: number
  phaseTransitionSeconds?: number
  openingRevealSeconds?: number
  toolbar?: ReactNode
  viewerTools?: MosaicViewerProps['viewerTools']
  renderNote?: MosaicViewerProps['renderNote']
  renderDetailTitle?: MosaicViewerProps['renderDetailTitle']
  renderCaption?: RenderCaption
  headlineEditor?: ReactNode
}) {
  const [preparing, setPreparing] = useState<string | null>(null)
  const surface = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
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
      <div className={styles.projectGlow} data-one-pager-glow aria-hidden="true" />
      <ExperimentGallery
        projects={projects}
        galleryTitle={galleryTitle}
        className={styles.page}
        prepareRouteProject={positionOnePagerProject}
        toolbar={preparing === null ? toolbar : undefined}
        viewerTools={viewerTools}
        comparisonTilt={settings.hoverTilt}
        dividerAngle={dividerAngle}
        dividerHitboxWidth={dividerHitboxWidth}
        phaseTransitionSeconds={phaseTransitionSeconds}
        openingRevealSeconds={openingRevealSeconds}
        renderNote={renderNote}
        projectSlides
        dockedDetails
        renderDetailTitle={renderDetailTitle}
        renderDetailIntro={renderCaption && (project => {
          const group = onePagerGroups.find(group =>
            group.projects.some(id => id === project.id),
          )!
          return renderCaption(project, group)
        })}
      >
        <DisplayModeControl />
        <OnePagerIntro
          biography={biography}
          headlineEditor={headlineEditor}
        />
        <OnePagerRows
          projects={projects}
          renderCaption={renderCaption}
          mode={mode}
          settings={settings}
          preparing={preparing}
          onPreparingChange={setPreparing}
        />
      </ExperimentGallery>
    </div>
  )
}
