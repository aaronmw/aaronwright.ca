'use client'

import { cn } from '@/lib/cn'
import Image from 'next/image'
import { controlStyle } from '@/lib/accentColors'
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
  defaultOpeningRevealSeconds,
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
import { headerEntranceTiming, heroTextFadeTiming, observeStickyIdentity } from './stickyIdentity'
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
    <div className={cn(styles.identity, 'grid justify-items-center text-center', !compact && 'box-border py-section')} data-one-pager-hero-content={compact ? undefined : true}>
      <PortfolioLogoMark className={cn(styles.logo, 'text-portfolio-accent-decoration')} />
      <PortfolioAboutName as="h1" className={cn(styles.name, 'max-w-full min-w-0 text-display-heading leading-[1.15] font-heading text-balance text-portfolio-text uppercase')} />
      <PortfolioProfessionalTitle className={cn(styles.role, 'mt-stroke-double w-full text-[clamp(1rem,2vw,1.25rem)] leading-normal font-normal text-balance text-portfolio-text')} />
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
      className={cn(styles.intro, 'col-span-full grid min-w-0 grid-cols-subgrid')}
    >
      <section
        className={cn(styles.hero, 'relative col-span-full grid grid-cols-subgrid items-center overflow-y-clip')}
        {...sectionNavigationProps}
        aria-label="Introduction"
        data-one-pager-hero
        {...hero}
        style={{
          '--one-pager-portrait-mask': heroPortraitMask,
          [heroTextFadeTiming.property]: `${heroTextFadeTiming.seconds}s`,
          [headerEntranceTiming.property]: `${headerEntranceTiming.seconds}s`,
        } as CSSProperties}
      >
        <div
          className={cn(styles.heroPortrait, 'absolute h-full w-1/2')}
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
        <div className={cn(styles.heroColumn, 'flex min-w-0 flex-col self-stretch')}>
          <div className={cn(styles.heroHeading, 'pointer-events-none flex-none')} data-one-pager-hero-stack>
            <HeaderIdentity />
          </div>
          <div ref={anchor} className="pointer-events-none w-px flex-1" aria-hidden="true" />
        </div>
        <div className={styles.identityBar} data-one-pager-compact-bar>
          <HeaderIdentity compact />
        </div>
        <DisplayModeControl />
      </section>
      <section className={cn(styles.headline, 'relative isolate col-span-full box-border grid min-h-[25vh] w-full content-center py-section text-center text-section-heading leading-tight font-heading tracking-normal text-balance')} {...headline} {...sectionNavigationProps} aria-label="Headline">
        {headlineEditor ?? (
          <PortfolioMarkdown>{introHeadline}</PortfolioMarkdown>
        )}
      </section>
      <section className={cn(styles.biography, 'col-span-full box-border grid min-h-[60vh] min-w-0 grid-cols-subgrid content-center py-section')} {...biographySection} {...sectionNavigationProps} aria-label="Biography">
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
      className={cn(styles.projects, 'col-span-full grid min-w-0 grid-cols-subgrid gap-y-0 pt-section')}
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
        className={cn(styles.projectsTitle, 'col-span-full mx-0 mt-0 mb-3 text-center text-section-heading leading-[1.15] font-heading text-balance')}
        {...sectionNavigationProps}
      >
        <PageText field="projectsHeading" />
      </h2>
      <nav className={cn(styles.projectTypeNav, 'sticky z-2 flex w-screen items-center overflow-x-auto')} aria-label="Project types">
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
      <div className={cn(styles.projectList, 'col-span-full grid min-w-0 grid-cols-subgrid')}>
        {groups.map(({ group, members }) => (
          <div
            key={group.id}
            className="col-span-full grid min-w-0 grid-cols-subgrid"
            role="group"
            aria-labelledby={group.id}
          >
            <span id={group.id} className={cn(styles.projectGroupAnchor, 'col-span-full self-center overflow-clip')} tabIndex={-1}>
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
                  className={cn(styles.project, 'col-span-full box-border grid min-h-[60vh] min-w-0 grid-cols-subgrid content-center items-center gap-y-project-gap py-section')}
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
                  <div className={cn(styles.caption, 'grid min-w-0 grid-cols-1 gap-y-logo text-copy leading-copy font-copy')}>
                    <ProjectCaption
                      project={project}
                      category={group.title}
                      content={caption}
                      heading="h3"
                      titleId={titleId}
                      summaryId={summaryId}
                    />
                  </div>
                  <div className={cn(styles.media, 'grid min-w-0 justify-items-center justify-self-center')}>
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
  introLight,
  introDark,
  introAccent,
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
  openingRevealSeconds = defaultOpeningRevealSeconds,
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
  introLight?: string
  introDark?: string
  introAccent?: string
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
  const observeTheme = useEffectEvent((element: HTMLElement) => observeOnePagerTheme(element, themeOverrides, introLight, introDark))
  useLayoutEffect(() => {
    if (surface.current) return observeTheme(surface.current)
  }, [scrollStops, introLight, introDark])
  useEffect(() => {
    const main = surface.current?.querySelector('main')
    if (main) return observeSectionNavigation(main)
  }, [])
  return (
    <div
      ref={surface}
      className={cn(styles.surface, 'isolate overflow-x-clip')}
      style={
        {
          ...(introAccent && controlStyle(introAccent)),
          '--one-pager-section-padding': `${sectionPadding}px`,
          '--gallery-phase-duration': `${phaseTransitionSeconds}s`,
          '--gallery-opening-duration': `${openingRevealSeconds}s`,
          '--gallery-thickness': `${settings.thickness}px`,
          '--gallery-tilt': `${settings.tilt}deg`,
          '--gallery-hover-scale': settings.hoverScale,
          '--gallery-inactive-opacity': settings.inactiveOpacity,
        } as CSSProperties
      }
    >
      <div className={cn(styles.projectGlow, 'pointer-events-none fixed inset-0 h-screen w-screen opacity-0 mix-blend-overlay')} data-one-pager-glow aria-hidden="true" />
      <ExperimentGallery
        projects={projects}
        galleryTitle={galleryTitle}
        className={cn(styles.page, 'mx-auto box-border grid w-full max-w-content px-page text-portfolio-text')}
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
