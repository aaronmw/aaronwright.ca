'use client'

import Image from 'next/image'
import { aboutPortrait, heroPortraitMask } from '@/lib/aboutPortrait'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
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
import { PortfolioActionLink } from '../portfolio/presentation/PortfolioActionLink'
import { PortfolioLogoMark } from '../portfolio/presentation/PortfolioLogoMark'
import {
  PortfolioAboutLinks,
  PortfolioAboutName,
  PortfolioProfessionalTitle,
  PortfolioBiography,
} from '../portfolio/presentation/PortfolioAboutContent'
import { positionOnePagerProject, type OnePagerGroup } from './projects'
import { PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { DisplayModeControl } from './DisplayModeControl'
import { biographySectionTarget, heroTarget, introHeadlineTarget, projectSectionTarget, projectsHeadingTarget, useTuningTarget } from './tuningTargets'
import { PageText, useProjectGroups } from './PageCopy'
import { ProjectCaption, type ProjectCaptionContent } from './ProjectCaption'
import { defaultElasticSlideGap, sectionPaddingField } from './cardPreferences'
import { introHeadline } from './introCopy'
import { onePagerTheme, type OnePagerTheme } from './themes'
import { observeStickyIdentity } from './stickyIdentity'
import { observeOnePagerTheme } from './scrollTheme'
import { observeSectionNavigation, sectionNavigationProps } from './sectionNavigation'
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
  group: OnePagerGroup,
) => ProjectCaptionContent

function HeaderIdentity({ compact = false }: { compact?: boolean }) {
  return (
    <div className={styles.identity} data-one-pager-hero-content={compact ? undefined : true}>
      <PortfolioLogoMark className={styles.logo} />
      <PortfolioAboutName as="h1" className={styles.name} />
      <PortfolioProfessionalTitle className={styles.role} />
    </div>
  )
}

export function OnePagerIntro({
  biography,
  headlineEditor,
  biographyEditor,
}: {
  biography: string
  headlineEditor?: ReactNode
  biographyEditor?: (preview: ReactNode) => ReactNode
}) {
  const hero = useTuningTarget(heroTarget)
  const headline = useTuningTarget(introHeadlineTarget)
  const biographySection = useTuningTarget(biographySectionTarget)
  const anchor = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (anchor.current) return observeStickyIdentity(anchor.current)
  }, [])
  return (
    <header
      id="about"
      className={styles.intro}
    >
      <section
        className={styles.hero}
        {...sectionNavigationProps}
        aria-label="Introduction"
        data-one-pager-hero
        {...hero}
        style={{ '--one-pager-portrait-mask': heroPortraitMask } as CSSProperties}
      >
        <div
          className={styles.heroPortrait}
          style={{ '--portrait-hover': `url("${aboutPortrait.hoverSrc}")` } as CSSProperties}
        >
          <Image
            src={aboutPortrait.src}
            width={aboutPortrait.width}
            height={aboutPortrait.height}
            alt={aboutPortrait.alt}
            draggable={false}
            loading="eager"
            unoptimized
          />
        </div>
        <div className={styles.heroColumn}>
          <div className={styles.heroHeading} data-one-pager-hero-stack>
            <HeaderIdentity />
          </div>
          <div ref={anchor} className={styles.stickyAnchor} aria-hidden="true" />
        </div>
        <div className={styles.identityBar} data-one-pager-compact-bar>
          <HeaderIdentity compact />
        </div>
        <DisplayModeControl />
      </section>
      <section className={styles.headline} {...headline} {...sectionNavigationProps} aria-label="Headline">
        {headlineEditor ?? (
          <PortfolioMarkdown>{introHeadline}</PortfolioMarkdown>
        )}
      </section>
      <section className={styles.biography} {...biographySection} {...sectionNavigationProps} aria-label="Biography">
        <PortfolioBiography markdown={biography} editor={biographyEditor}>
          <PortfolioAboutLinks compact />
        </PortfolioBiography>
      </section>
    </header>
  )
}

function ProjectSection({ projectId, ...props }: ComponentPropsWithoutRef<'section'> & { projectId: string }) {
  const tuning = useTuningTarget(projectSectionTarget(projectId))
  return <section {...props} {...tuning} data-one-pager-project={projectId} />
}

function OnePagerRows({
  projects,
  themeOverrides,
  mode,
  settings,
  openingRevealSeconds,
  renderCaption,
}: {
  projects: MosaicProject[]
  themeOverrides?: Record<string, OnePagerTheme>
  mode: GalleryMediaMode
  settings: GallerySettings
  openingRevealSeconds?: number
  renderCaption?: RenderCaption
}) {
  const heading = useTuningTarget(projectsHeadingTarget)
  const { playbackPaused: locked, viewerProjectId, visitedProjects } =
    useExperimentGallery()
  const root = useRef<HTMLElement>(null)
  const [viewport, setViewport] = useState<ViewportSelection>({
    center: null,
    visible: [],
  })
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const openCard = useGalleryOpening(openingRevealSeconds)
  const entries = new Map(
    projects.map((project, index) => [project.id, { project, index }]),
  )
  const groups = useProjectGroups().map(group => ({
    group,
    members: group.projects.flatMap(id => {
      const entry = entries.get(id)
      return entry ? [entry] : []
    }),
  })).filter(({ members }) => members.length > 0)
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
          '--comparison-resting-skew': `${-settings.dividerRestingTilt}deg`,
          '--redesign-hover-travel': `${settings.hoverTravel}%`,
          '--redesign-hover-cycle': `${settings.hoverCycle}s`,
          '--redesign-hover-ramp': `${settings.hoverRamp}s`,
          '--redesign-hover-ramp-down': `${settings.hoverRampDown}s`,
          '--redesign-ramp-offset': ramp.phaseOffset,
          '--redesign-ramp-easing': ramp.easing,
          '--redesign-hover-tilt': `${settings.hoverTilt}deg`,
        } as CSSProperties
      }
      aria-labelledby="one-pager-projects-title"
    >
      <h2
        {...heading}
        id="one-pager-projects-title"
        className={styles.projectsTitle}
        {...sectionNavigationProps}
      >
        <PageText field="projectsHeading" />
      </h2>
      <nav className={styles.projectTypeNav} aria-label="Project types">
        {groups.map(({ group, members }) => (
          <PortfolioActionLink
            key={group.id}
            href={`#${group.id}`}
            variant="unfilled"
            compact
            count={members.length}
          >
            {group.title}
          </PortfolioActionLink>
        ))}
      </nav>
      <div className={styles.projectList}>
        {groups.map(({ group, members }) => (
          <div
            key={group.id}
            className={styles.projectGroup}
            role="group"
            aria-labelledby={group.id}
          >
            <span id={group.id} className={styles.projectGroupAnchor} tabIndex={-1}>
              {group.title}
            </span>
            {members.map(({ project, index }) => {
              const { id } = project
              const caption = renderCaption?.(project, group)
              const summaryId = `one-pager-${id}-summary`
              const titleId = `one-pager-${id}-title`
              const visible = visibleIndices.has(index)
              const theme = themeOverrides?.[id] ?? onePagerTheme(id)
              return (
                <ProjectSection
                  key={id}
                  projectId={id}
                  className={styles.project}
                  style={
                    {
                      ...project.accentStyle,
                      '--one-pager-project-text': theme.text,
                      '--one-pager-project-light': theme.background,
                      '--one-pager-project-muted': theme.muted,
                    } as CSSProperties
                  }
                  {...sectionNavigationProps}
                  aria-keyshortcuts="ArrowUp ArrowDown Enter Space"
                  aria-haspopup="dialog"
                  aria-describedby={summaryId}
                  onFocus={event => {
                    if (event.target === event.currentTarget && event.currentTarget.matches(':focus-visible')) setFocused(index)
                  }}
                  onBlur={event => {
                    if (event.target === event.currentTarget) setFocused(null)
                  }}
                  onKeyDown={event => {
                    if (event.target !== event.currentTarget || locked || event.defaultPrevented) return
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
                    event.preventDefault()
                    if (!event.repeat) event.currentTarget.querySelector<HTMLButtonElement>('button[data-mosaic-project]')?.click()
                  }}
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
                      tabIndex={-1}
                      index={index}
                      angle={-settings.angle}
                      captionId={summaryId}
                      scrollAxis="vertical"
                      sizing="square"
                      emphasized={index === emphasis}
                      dimmed={emphasis !== null && index !== emphasis}
                      flat={project.id === viewerProjectId}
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
                </ProjectSection>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

export function OnePager({
  projects,
  themeOverrides,
  galleryTitle,
  biography,
  panelLoading,
  sectionPadding = sectionPaddingField.default,
  mode = 'stills',
  settings = defaultCardSettings,
  dividerAngle,
  dividerHitboxWidth,
  phaseTransitionSeconds = defaultPhaseTransitionSeconds,
  openingRevealSeconds,
  toolbar,
  elasticSlideGap = defaultElasticSlideGap,
  sidebarBranches,
  viewerTools,
  renderNote,
  renderAnnotation,
  renderDetailTitle,
  renderCaption,
  headlineEditor,
  biographyEditor,
}: OnePagerProps & {
  themeOverrides?: Record<string, OnePagerTheme>
  panelLoading?: boolean
  sectionPadding?: number
  mode?: GalleryMediaMode
  settings?: GallerySettings
  dividerAngle?: number
  dividerHitboxWidth?: number
  phaseTransitionSeconds?: number
  openingRevealSeconds?: number
  toolbar?: ReactNode
  elasticSlideGap?: boolean
  sidebarBranches?: MosaicViewerProps['sidebarBranches']
  viewerTools?: MosaicViewerProps['viewerTools']
  renderNote?: MosaicViewerProps['renderNote']
  renderAnnotation?: MosaicViewerProps['renderAnnotation']
  renderDetailTitle?: MosaicViewerProps['renderDetailTitle']
  renderCaption?: RenderCaption
  headlineEditor?: ReactNode
  biographyEditor?: (preview: ReactNode) => ReactNode
}) {
  const surface = useRef<HTMLDivElement>(null)
  const groups = useProjectGroups()
  // Only changes to the scroll timeline's colour stops require new measurements.
  const scrollStops = projects.map(({ id }) => {
    const theme = themeOverrides?.[id] ?? onePagerTheme(id)
    return [id, theme.background, theme.text].join('/')
  }).join('|')
  const observeTheme = useEffectEvent((element: HTMLElement) => observeOnePagerTheme(element, themeOverrides))
  useLayoutEffect(() => {
    if (surface.current) return observeTheme(surface.current)
  }, [scrollStops])
  useEffect(() => {
    const main = surface.current?.querySelector('main')
    if (main) return observeSectionNavigation(main)
  }, [])
  return (
    <div
      ref={surface}
      className={styles.surface}
      style={
        {
          '--one-pager-section-padding': `${sectionPadding}px`,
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
        panelLoading={panelLoading}
        prepareRouteProject={positionOnePagerProject}
        toolbar={toolbar}
        viewerTools={viewerTools}
        comparisonTilt={settings.hoverTilt}
        dividerFade={settings.dividerFade}
        dividerAngle={dividerAngle}
        dividerHitboxWidth={dividerHitboxWidth}
        phaseTransitionSeconds={phaseTransitionSeconds}
        openingRevealSeconds={openingRevealSeconds}
        elasticSlideGap={elasticSlideGap}
        sidebarBranches={sidebarBranches}
        renderNote={renderNote}
        renderAnnotation={renderAnnotation}
        projectSlides
        dockedDetails
        renderDetailTitle={renderDetailTitle}
        renderDetailIntro={renderCaption && (project => {
          const group = groups.find(group =>
            group.projects.some(id => id === project.id),
          )!
          return renderCaption(project, group)
        })}
      >
        <OnePagerIntro
          biography={biography}
          headlineEditor={headlineEditor}
          biographyEditor={biographyEditor}
        />
        <OnePagerRows
          projects={projects}
          themeOverrides={themeOverrides}
          renderCaption={renderCaption}
          mode={mode}
          settings={settings}
          openingRevealSeconds={openingRevealSeconds}
        />
      </ExperimentGallery>
    </div>
  )
}
