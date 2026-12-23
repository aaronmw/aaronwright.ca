import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import type { ControllerRef } from 'yet-another-react-lightbox'
import { flushSync } from 'react-dom'
import type { OpeningSweep } from '../gallery/openingSweep'
import { captureComparisonSurface } from '../comparison/snapshot'
import { motionMs } from '@/lib/portfolioTokens'
import { isTuningPopupTarget } from '../one-pager/tuningTargets'
import { gsap, mosaicEase, seconds } from './motion'
import { createViewerMotion } from './viewerMotion'
import {
  prepareMosaicViewerVideo,
  waitForMosaicViewerVisual,
} from './viewerMedia'
import type {
  ComparisonState,
  MosaicMedia,
  MosaicOrigin,
  MosaicProject,
} from './types'
import styles from './MosaicViewer.module.css'
import theme from './MosaicTheme.module.css'
import treatment from './mediaTreatment.module.css'
import {
  captureComparisonCanvas,
  captureVideoCanvas,
  captureMosaicOrigin,
} from './mediaSnapshot'
import { addReturnCrossfade, comparisonReturnPreview, viewerReturnGeometry } from './viewerReturn'
import { mediaCover, mediaMask } from './mediaClip'
import type { AnnotationLocation, AnnotationScope, SlideAnnotation } from './annotations'
import type { ViewerAuthoring } from './ViewerAnnotations'
import type { NotesPresentation } from './notesPresentation'
import type { SidebarBranches } from '../one-pager/cardPreferences'
import type { ProjectCaptionContent } from '../one-pager/ProjectCaption'
import type { ProjectNavigation, ProjectDestination } from '../one-pager/ProjectSwitcher'
import {
  hideMosaicSource,
  prepareMosaicReturn,
  restoreMosaicReturnFrame,
} from './sourceVisual'

type Rect = MosaicOrigin['media']
export type RenderDetailTitleEditor = (
  finish: (restoreFocus: boolean) => void,
  click?: MouseEvent<HTMLButtonElement>,
) => ReactNode
type Visual = HTMLImageElement | HTMLCanvasElement | HTMLDivElement
type TransitionLayer = {
  layer: HTMLDivElement
  image: Visual
  incoming?: Visual
  poseAnimation?: Animation
}
type ViewerMotion = ReturnType<typeof createViewerMotion>

const viewerImageSelector = '.yarl__slide_current img.yarl__slide_image'
export type MosaicViewerProps = {
  project: MosaicProject
  index: number
  open: boolean
  origin: MosaicOrigin | null
  onIndexChange: (index: number) => void
  onRequestClose: () => void
  directPortal?: HTMLElement
  projectNavigation?: ProjectNavigation
  initialDestination?: ProjectDestination
  switchingProject?: boolean
  onOpened?: () => void
  onExited: () => void
  initialComparisonValue?: number
  comparisonTilt?: number
  dividerRestingTilt?: number
  dividerFade?: number
  dividerAngle?: number
  dividerHitboxWidth?: number
  phaseTransitionSeconds?: number
  openingRevealSeconds?: number
  /** Gallery opts into project slides and a crossfading return to its cover. */
  projectSlides?: boolean
  notesPresentation?: NotesPresentation
  dockedDetails?: boolean
  elasticSlideGap?: boolean
  sidebarBranches?: SidebarBranches
  renderDetailIntro?: (project: MosaicProject) => ProjectCaptionContent
  renderDetailTitle?: (
    project: MosaicProject,
    media: MosaicMedia,
    phase: ComparisonState | undefined,
    fallback: string,
  ) => { title: string; editor: RenderDetailTitleEditor; targetId?: string }
  renderAnnotation?: (
    project: MosaicProject,
    media: MosaicMedia,
    scope: AnnotationScope,
    note: SlideAnnotation,
  ) => {
    targetId?: string
    editor: RenderDetailTitleEditor
    body: ReactNode
    openPanel?: (heading: HTMLElement) => void
  }
  renderNote?: (
    project: MosaicProject,
    media: MosaicMedia,
    state: ComparisonState,
  ) => {
    markdown: string
    editor: ReactNode
  }
  viewerTools?: (context: ViewerAuthoring) => ReactNode
  annotationRequest?: AnnotationLocation
  finishAnnotationRequest?: (request: AnnotationLocation) => void
}

function fitRect(media: MosaicMedia, bounds: Rect): Rect {
  const scale = Math.min(
    1,
    bounds.width / media.width,
    bounds.height / media.height,
  )
  const width = media.width * scale
  const height = media.height * scale
  return {
    left: bounds.left + (bounds.width - width) / 2,
    top: bounds.top + (bounds.height - height) / 2,
    width,
    height,
  }
}

function destinationRect(viewer: HTMLElement, media: MosaicMedia): Rect {
  const video = media.video
    ? viewer.querySelector<HTMLVideoElement>('.yarl__slide_current video')
    : null
  const videoRect = video?.getBoundingClientRect()
  if (videoRect && videoRect.width > 0 && videoRect.height > 0) return videoRect
  // CSS owns the stage and media insets. Prefer the rendered pixels, including
  // letterboxing, before falling back to the measured carousel.
  const target = viewer.querySelector<HTMLElement>(
    media.imageLayout === 'scroll'
      ? '.yarl__slide_current [data-scrolling-image]'
      : media.comparison
        ? '.yarl__slide_current [data-image-comparison]'
        : media.video
          ? '.yarl__slide_current .yarl__video_container'
          : '.yarl__slide_current img.yarl__slide_image',
  )
  const rect = target?.getBoundingClientRect()
  if (rect && rect.width > 0 && rect.height > 0)
    return media.video ? fitRect(media, rect) : rect
  const bounds =
    viewer.querySelector<HTMLElement>('.yarl__slide_current') ??
    viewer.querySelector<HTMLElement>('.yarl__container') ??
    viewer.querySelector<HTMLElement>('[data-project-viewer-stage]') ??
    viewer
  return fitRect(media, bounds.getBoundingClientRect())
}
function rectTransform(from: Rect, to: Rect) {
  return `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`
}
function clipRect(rect: Rect) {
  return `inset(${rect.top}px ${innerWidth - rect.left - rect.width}px ${innerHeight - rect.top - rect.height}px ${rect.left}px)`
}
function center(rect: Rect) {
  return `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`
}
function setRect(image: Visual, rect: Rect) {
  Object.assign(image.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    transform: 'none',
  })
}

function snapshot(image: Visual) {
  if (image instanceof HTMLDivElement) return captureComparisonSurface(image)
  return image instanceof HTMLCanvasElement ? image : image.src
}

export function useMosaicViewerTransition(
  props: MosaicViewerProps,
  prepareClose?: (signal: AbortSignal) => Promise<void>,
  handoffComparison?: (sweep: OpeningSweep) => void,
  collapseDetails?: () => void,
) {
  const { index, open } = props
  const dismissWithEscape = useEffectEvent(() => {
    if (open) (collapseDetails ?? props.onRequestClose)()
  })
  const latest = useRef(props)
  const closePreparation = useRef(prepareClose)
  useLayoutEffect(() => {
    latest.current = props
    closePreparation.current = prepareClose
  })
  const controller = useRef<ControllerRef>(null)
  const transition = useRef<TransitionLayer | null>(null)
  const motion = useRef<ViewerMotion | null>(null)
  const preparation = useRef<AbortController | null>(null)
  const resumeTime = useRef<number | undefined>(undefined)
  const generation = useRef(0)
  const closing = useRef(false)
  const exited = useRef(false)
  const mounted = useRef(true)
  const busy = useRef(true)
  const previousIndex = useRef(index)
  const [phase, setPhase] = useState<'opening' | 'open' | 'closing'>('opening')
  const [reducedMotion, setReducedMotion] = useState(true)

  function root() {
    return document.querySelector<HTMLElement>(`.${styles.root}`)
  }
  function tile() {
    return document.querySelector<HTMLElement>(
      `[data-mosaic-project="${CSS.escape(latest.current.project.slug)}"]`,
    )
  }
  function invalidatePreparation() {
    generation.current += 1
    preparation.current?.abort()
    preparation.current = new AbortController()
  }
  function cancelAnimations() {
    invalidatePreparation()
    const previous = motion.current
    motion.current = null
    previous?.context.revert()
  }
  function removeLayer() {
    transition.current?.poseAnimation?.cancel()
    transition.current?.layer.remove()
    transition.current = null
  }
  function driveMotion(expanded: boolean) {
    const active = motion.current
    const viewer = root()
    if (!active || !viewer) return false
    invalidatePreparation()
    closing.current = !expanded
    busy.current = true
    setPhase(expanded ? 'opening' : 'closing')
    viewer.dataset.mosaicTransitionState = !transition.current
      ? expanded
        ? 'opening-fade'
        : 'closing-fade'
      : expanded
        ? 'opening'
        : 'closing'
    if (!expanded)
      viewer.querySelectorAll('video').forEach(video => video.pause())
    if (active.opensAtEnd && transition.current?.image instanceof HTMLDivElement) {
      const elapsed = active.timeline.time()
      latest.current.origin?.openingSweep?.redirectPreview(
        expanded,
        expanded ? active.timeline.duration() - elapsed : elapsed,
      )
    }
    active.setExpanded(expanded)
    return true
  }
  function tween(
    timeline: gsap.core.Timeline,
    element: HTMLElement | Animation,
    from: gsap.TweenVars,
    to: gsap.TweenVars,
    duration: number,
    at = 0,
  ) {
    timeline.fromTo(
      element,
      from,
      {
        ...to,
        duration: seconds(duration),
        ease: mosaicEase.viewer,
        immediateRender: false,
      },
      at,
    )
  }
  async function makeLayer(
    source: string | HTMLCanvasElement | HTMLDivElement,
    rect: Rect,
    media: MosaicMedia,
    scrollPosition = 0,
  ): Promise<TransitionLayer> {
    const layer = document.createElement('div')
    layer.className = `${styles.transition} ${theme.scope} ${treatment.surface}`
    for (const [property, value] of Object.entries(
      latest.current.project.viewerAccentStyle ??
        latest.current.project.accentStyle ??
        {},
    )) {
      layer.style.setProperty(property, value)
    }
    layer.dataset.mosaicTransition = 'true'
    layer.setAttribute('aria-hidden', 'true')
    let image: Visual
    if (typeof source === 'string') {
      const poster = document.createElement('img')
      poster.src = source
      poster.alt = ''
      poster.draggable = false
      try {
        await poster.decode()
      } catch {
        /* YARL provides the media error UI. */
      }
      image = poster
    } else if (source instanceof HTMLDivElement || !source.parentNode) {
      // Fresh canvas snapshots already belong to this transition. Copy only
      // if an interrupted transition still needs its own canvas on screen.
      image = source
    } else {
      image = document.createElement('canvas')
      image.width = source.width
      image.height = source.height
      image.getContext('2d')?.drawImage(source, 0, 0)
    }
    setRect(image, rect)
    if (media.imageLayout === 'scroll') {
      // Animate only the visible crop, even when leaving halfway down a page.
      image.style.objectFit = 'cover'
      image.style.objectPosition = `center ${scrollPosition * 100}%`
    }
    image.classList.add(treatment.masked)
    if (mediaCover(media.clip)) image.classList.add(treatment.cover)
    image.style.setProperty('--mosaic-media-mask', mediaMask(media.clip))
    layer.append(image)
    return { layer, image }
  }
  function installLayer(
    next: TransitionLayer,
    viewer: HTMLElement,
    state: 'opening' | 'closing',
  ) {
    // One synchronous ownership swap: ready pixels replace the whole source.
    removeLayer()
    document.body.append(next.layer)
    transition.current = next
    hideMosaicSource(tile())
    viewer.dataset.mosaicTransitionState = state
  }
  function finishExit() {
    if (exited.current || !mounted.current) return
    exited.current = true
    invalidatePreparation()
    motion.current?.timeline.pause()
    // Keep the last visual until unmount's layout cleanup restores the source.
    latest.current.onExited()
  }
  function valid(token: number) {
    return mounted.current && !exited.current && token === generation.current
  }

  function mediaPreparation(token: number) {
    if (!preparation.current) preparation.current = new AbortController()
    return {
      signal: preparation.current.signal,
      current: () => valid(token) && !closing.current,
    }
  }
  function waitForViewerVisual(viewer: HTMLElement, token: number) {
    return waitForMosaicViewerVisual(viewer, {
      ...mediaPreparation(token),
      direct: Boolean(latest.current.directPortal),
      switching: latest.current.switchingProject,
    })
  }
  function prepareViewerVideo(video: HTMLVideoElement, token: number) {
    const target =
      latest.current.index === 0
        ? (resumeTime.current ?? latest.current.origin?.videoTime)
        : undefined
    return prepareMosaicViewerVideo(video, {
      ...mediaPreparation(token),
      target,
    })
  }

  async function finishOpen(token: number) {
    if (!valid(token) || closing.current) return
    const viewer = root()
    if (!viewer) return
    await waitForViewerVisual(viewer, token)
    if (!valid(token) || closing.current) return
    const image = viewer.querySelector<HTMLImageElement>(viewerImageSelector)
    if (image && (!latest.current.switchingProject || image.complete)) {
      try {
        await image.decode()
      } catch {
        /* Native error UI remains available. */
      }
    }
    if (!valid(token) || closing.current) return
    const video = viewer.querySelector<HTMLVideoElement>(
      '.yarl__slide_current video',
    )
    // During a view transition the browser suspends frame presentation.
    // Use the incoming poster and let the open viewer start playback.
    if (video && !latest.current.switchingProject && !latest.current.directPortal && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      await prepareViewerVideo(video, token)
    if (!valid(token) || closing.current) return
    const sweep = latest.current.origin?.openingSweep
    if (sweep && handoffComparison && latest.current.index === 0) {
      flushSync(() => handoffComparison(sweep))
    }
    const hiddenTile = tile()
    hideMosaicSource(hiddenTile)
    if (hiddenTile) prepareMosaicReturn(hiddenTile)
    removeLayer()
    cancelAnimations()
    viewer.style.opacity = '1'
    viewer.dataset.mosaicTransitionState = 'open'
    busy.current = false
    setPhase('open')
    latest.current.onOpened?.()
  }

  function startMotion(
    opensAtEnd: boolean,
    build: (timeline: gsap.core.Timeline) => void,
  ) {
    const active = createViewerMotion(opensAtEnd, build, expanded => {
      if (motion.current !== active || !mounted.current) return
      if (expanded && latest.current.open && !closing.current)
        void finishOpen(generation.current)
      else if (!expanded && !latest.current.open && closing.current)
        finishExit()
    })
    motion.current = active
    active.timeline.play()
  }

  async function beginOpen() {
    if (!mounted.current) return
    if (!latest.current.open) {
      finishExit()
      return
    }
    const viewer = root()
    if (!viewer) return
    if (closing.current && driveMotion(true)) return
    if (
      closing.current &&
      !transition.current &&
      viewer.dataset.mosaicTransitionState === 'open'
    ) {
      // A return snapshot may still be decoding. The live viewer never left its
      // open endpoint, so cancel that obsolete preparation without replaying it.
      cancelAnimations()
      closing.current = false
      busy.current = false
      setPhase('open')
      return
    }
    const { project, index: currentIndex, origin } = latest.current
    const media = project.media[currentIndex]
    const sourceTile = tile()
    const sourceMedia = sourceTile?.querySelector<HTMLElement>(
      '[data-mosaic-media]',
    )
    const existing = transition.current
    const initialRect =
      existing?.image.getBoundingClientRect() ??
      (origin?.pose ? origin.media : undefined) ??
      sourceMedia?.getBoundingClientRect() ??
      origin?.media
    const initialClip = existing
      ? getComputedStyle(existing.layer).clipPath
      : origin
        ? clipRect(origin.tile)
        : 'inset(0px 0px 0px 0px)'
    const initialFilter = existing
      ? getComputedStyle(existing.layer).filter
      : sourceMedia
        ? getComputedStyle(sourceMedia).filter
        : 'none'
    const sourceOpacity = existing
      ? getComputedStyle(existing.layer).opacity
      : sourceTile
        ? getComputedStyle(sourceTile).opacity
        : '1'
    const initialOpacity = closing.current
      ? getComputedStyle(viewer).opacity
      : '0'
    const initialSource = existing
      ? snapshot(existing.image)
      : origin?.frame
    // Commit interrupted geometry before cancelling the old animation.
    if (existing && initialRect) {
      const opacity = getComputedStyle(existing.layer).opacity
      setRect(existing.image, initialRect)
      Object.assign(existing.layer.style, {
        clipPath: initialClip,
        filter: initialFilter,
        opacity,
      })
    }
    cancelAnimations()
    const token = generation.current
    closing.current = false
    busy.current = true
    setPhase('opening')
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = motionMs(origin ? 'viewerTransform' : 'viewerFade')
    const skipEntrance = latest.current.switchingProject
      ? typeof document.startViewTransition === 'function'
      : latest.current.directPortal
    if (reduce || !duration || skipEntrance) {
      await finishOpen(token)
      return
    }
    if (!latest.current.switchingProject && (media.video || media.comparison || (props.dockedDetails && origin))) {
      await waitForViewerVisual(viewer, token)
      if (!valid(token) || closing.current) return
    }
    const fitted = destinationRect(viewer, media)
    // Let the chosen video's first bytes arrive during the opening motion.
    // Playback and the handoff to a decoded frame still belong to finishOpen.
    if (media.video && !latest.current.switchingProject && !latest.current.directPortal) {
      const video = viewer.querySelector<HTMLVideoElement>('.yarl__slide_current video')
      if (video) video.preload = 'auto'
    }
    const sweep = !existing && currentIndex === 0 ? origin?.openingSweep?.preview() : undefined
    let next: TransitionLayer | null = null
    if (origin && initialRect) {
      // Keyboard and caption activation can beat the cover download. Animate
      // the first available comparison, never a blank snapshot of the skeleton.
      const comparison = media.comparison && (
        sourceTile?.querySelector('[data-comparison-state="ready"]')
          ? sourceTile
          : viewer.querySelector<HTMLElement>('.yarl__slide_current:has([data-comparison-state="ready"])')
      )
      const source = sweep?.image ?? initialSource ?? (comparison
        ? captureComparisonCanvas(comparison)
        : media.comparison ? null : origin.poster)
      if (source) next = await makeLayer(source, fitted, media)
    }
    if (!valid(token) || closing.current) return
    if (next && initialRect) {
      next.layer.style.clipPath = initialClip
      next.layer.style.filter = initialFilter
      next.layer.style.opacity = sourceOpacity
      next.image.style.transform = rectTransform(fitted, initialRect)
      if (!existing && origin?.pose) {
        const perspective = `perspective(${origin.pose.perspective}px)`
        // Rotate the crop and its pixels together around the moving card center.
        next.layer.style.overflow = 'visible'
        next.poseAnimation = next.layer.animate([
          { transform: `${perspective} ${origin.pose.transform}`, transformOrigin: center(origin.tile) },
          { transform: perspective, transformOrigin: center(fitted) },
        ], { duration, fill: 'both' })
        next.poseAnimation.pause()
        next.poseAnimation.currentTime = 0
      }
      installLayer(next, viewer, 'opening')
      sweep?.start()
    } else {
      hideMosaicSource(sourceTile)
      viewer.dataset.mosaicTransitionState = 'opening-fade'
    }
    startMotion(true, timeline => {
      timeline.addLabel('grid', 0)
      if (next && initialRect) {
        if (next.poseAnimation) {
          tween(timeline, next.poseAnimation, { currentTime: 0 }, { currentTime: duration }, duration)
        }
        tween(
          timeline,
          next.layer,
          {
            clipPath: initialClip,
            filter: initialFilter,
            opacity: sourceOpacity,
          },
          {
            clipPath: 'inset(0px 0px 0px 0px)',
            filter: 'blur(0px)',
            opacity: 1,
          },
          duration,
        )
        tween(
          timeline,
          next.image,
          { transform: rectTransform(fitted, initialRect) },
          { transform: 'none' },
          duration,
        )
      }
      tween(
        timeline,
        viewer,
        { opacity: initialOpacity },
        { opacity: 1 },
        duration,
      )
      timeline.addLabel('visual-ready')
    })
  }

  async function beginClose() {
    if (closing.current || exited.current) return
    if (busy.current && driveMotion(false)) return
    closing.current = true
    busy.current = true
    const viewer = root()
    if (
      !viewer ||
      (!transition.current && viewer.dataset.mosaicTransitionState !== 'open')
    ) {
      finishExit()
      return
    }
    // Notes exit and any comparison preparation finish before capturing media
    // and transferring ownership to the existing transition layer.
    if (closePreparation.current) {
      invalidatePreparation()
      const token = generation.current
      await closePreparation.current(preparation.current!.signal)
      if (!valid(token) || !closing.current || latest.current.open) return
    }
    const sourceTile = tile()
    const sourceMedia = sourceTile?.querySelector<HTMLElement>(
      '[data-mosaic-media]',
    )
    // A direct link or a replaced card may not have been ready at open time.
    if (sourceTile) prepareMosaicReturn(sourceTile)
    const existing = transition.current
    const visible = viewer.querySelector<HTMLImageElement | HTMLVideoElement>(
      `${viewerImageSelector}, .yarl__slide_current video`,
    )
    const scroller = visible?.closest<HTMLElement>('[data-scrolling-image]')
    const scrollPosition = scroller
      ? scroller.scrollTop / Math.max(1, scroller.scrollHeight - scroller.clientHeight)
      : 0
    const rect =
      existing?.image.getBoundingClientRect() ??
      scroller?.getBoundingClientRect() ??
      visible?.getBoundingClientRect() ??
      destinationRect(
        viewer,
        latest.current.project.media[latest.current.index],
      )
    const currentSlide =
      viewer.querySelector<HTMLElement>('.yarl__slide_current') ?? viewer
    const clip = existing
      ? getComputedStyle(existing.layer).clipPath
      : visible?.closest('.yarl__slide_wrapper_interactive')
        ? clipRect(currentSlide.getBoundingClientRect())
        : 'inset(0px 0px 0px 0px)'
    const filter = existing ? getComputedStyle(existing.layer).filter : 'none'
    const opacity = getComputedStyle(viewer).opacity
    // Fit uses the full media aspect ratio, independent of the video's
    // excerpt crop. Read both endpoints before changing playback or styles.
    const target =
      sourceTile && sourceMedia
        ? {
            tile: sourceTile.getBoundingClientRect(),
            media: sourceMedia.getBoundingClientRect(),
            filter: getComputedStyle(sourceMedia).filter,
          }
        : null
    const primary = latest.current.project.media[0]
    const comparisonReturn =
      !existing && latest.current.projectSlides && latest.current.index === 0 &&
      primary.comparison && sourceTile && sourceMedia
        ? comparisonReturnPreview(currentSlide, sourceTile)
        : undefined
    const source = existing
      ? snapshot(existing.image)
      : visible instanceof HTMLVideoElement
        ? (captureVideoCanvas(visible) ?? visible.poster)
        : (comparisonReturn?.image ??
          captureComparisonCanvas(currentSlide) ??
          visible?.currentSrc ??
          latest.current.project.media[latest.current.index].poster ??
          (latest.current.project.media[latest.current.index].video
            ? undefined
            : latest.current.project.media[latest.current.index].src))
    // Capture the visible media before disabling its interactive effects.
    setPhase('closing')
    if (visible instanceof HTMLVideoElement)
      resumeTime.current = visible.currentTime
    if (existing) {
      setRect(existing.image, rect)
      Object.assign(existing.layer.style, { clipPath: clip, filter })
    }
    // When the cover accepts this exact frame, the outgoing canvas already
    // contains the destination pixels. Avoid copying and blending it again.
    const sameVideoFrame =
      visible instanceof HTMLVideoElement &&
      source instanceof HTMLCanvasElement &&
      sourceTile &&
      latest.current.index === 0 &&
      restoreMosaicReturnFrame(sourceTile, source, visible.currentTime)
    cancelAnimations()
    const token = generation.current
    viewer.querySelectorAll('video').forEach(video => video.pause())
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const canTransform =
      target &&
      source &&
      (latest.current.projectSlides || latest.current.index === 0) &&
      rect.width > 0 &&
      target.media.width > 0
    const duration = motionMs(canTransform ? 'viewerTransform' : 'viewerFade')
    if (reduce || !duration) {
      finishExit()
      return
    }
    const next = source
      ? await makeLayer(
          source,
          rect,
          latest.current.project.media[latest.current.index],
          scrollPosition,
        )
      : null
    const returning = Boolean(
      latest.current.projectSlides && canTransform && next,
    )
    if (returning && !sameVideoFrame && !comparisonReturn && next && target && sourceTile) {
      const cover = captureMosaicOrigin(
        sourceTile as HTMLButtonElement,
        primary.poster ?? primary.src,
      )
      const incoming = await makeLayer(
        cover.frame ?? cover.poster,
        target.media,
        primary,
      )
      next.incoming = incoming.image
      next.incoming.style.opacity = '0'
      next.incoming.style.transform = rectTransform(
        target.media,
        viewerReturnGeometry(rect, target.media).incoming,
      )
      next.layer.append(next.incoming)
    }
    if (!valid(token) || !closing.current) return
    if (next) {
      next.layer.style.clipPath = clip
      next.layer.style.filter = filter
      installLayer(next, viewer, 'closing')
    } else viewer.dataset.mosaicTransitionState = 'closing-fade'
    setPhase('closing')
    startMotion(false, timeline => {
      timeline.addLabel('open', 0)
      if (next) {
        if (canTransform) {
          tween(
            timeline,
            next.layer,
            { clipPath: clip, filter },
            {
              clipPath: clipRect(target.tile),
              filter: target.filter,
            },
            duration,
          )
          if (comparisonReturn) {
            const { left, top, width, height } = target.media
            timeline.to(next.image, {
              ...comparisonReturn.centered, left, top, width, height,
              duration: seconds(duration), ease: mosaicEase.viewer,
            }, 0)
          } else {
            tween(
              timeline,
              next.image,
              { transform: 'none' },
              {
                transform: rectTransform(
                  rect,
                  returning
                    ? viewerReturnGeometry(rect, target.media).outgoing
                    : target.media,
                ),
              },
              duration,
            )
          }
          if (next.incoming) {
            addReturnCrossfade(
              timeline,
              next.image,
              next.incoming,
              seconds(duration),
              mosaicEase.viewer,
            )
          }
        } else
          tween(timeline, next.layer, { opacity: 1 }, { opacity: 0 }, duration)
      }
      tween(timeline, viewer, { opacity }, { opacity: 0 }, duration)
      timeline.addLabel('grid')
    })
  }

  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      cancelAnimations()
      removeLayer()
    }
  }, [])
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const resized = () => {
      if (!busy.current && !motion.current && !transition.current) return
      if (!latest.current.open) {
        closing.current = true
        finishExit()
        return
      }
      cancelAnimations()
      const viewer = root()
      if (!viewer) return
      const snapshot = transition.current
      if (snapshot) {
        snapshot.poseAnimation?.cancel()
        snapshot.image.style.opacity = '1'
        if (snapshot.incoming) snapshot.incoming.style.opacity = '0'
        setRect(
          snapshot.image,
          destinationRect(
            viewer,
            latest.current.project.media[latest.current.index],
          ),
        )
        Object.assign(snapshot.layer.style, {
          clipPath: 'inset(0px 0px 0px 0px)',
          filter: 'none',
          opacity: '1',
        })
      }
      closing.current = false
      viewer.style.opacity = '1'
      viewer.dataset.mosaicTransitionState = 'opening'
      void finishOpen(generation.current)
    }
    const updateMotion = () => {
      setReducedMotion(query.matches)
      if (query.matches) {
        root()
          ?.querySelectorAll('video')
          .forEach(video => video.pause())
        if (motion.current || transition.current) resized()
      }
    }
    updateMotion()
    query.addEventListener('change', updateMotion)
    const keyboard = (event: KeyboardEvent) => {
      if (isTuningPopupTarget(event.target)) return
      if (event.target instanceof Element && event.target.closest('dialog[data-fullscreen-image], dialog[data-project-tree]')) return
      if (event.key === 'Escape' && !document.fullscreenElement) {
        if (event.target instanceof Element && event.target.closest('[data-inline-copy-editor]')) return
        if (document.querySelector(':popover-open:not([role="tooltip"]), [data-dev-screenshot]'))
          return
        event.preventDefault()
        event.stopPropagation()
        dismissWithEscape()
      } else if (
        busy.current &&
        ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
      ) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', keyboard, true)
    window.addEventListener('resize', resized)
    return () => {
      query.removeEventListener('change', updateMotion)
      window.removeEventListener('keydown', keyboard, true)
      window.removeEventListener('resize', resized)
    }
  }, [])
  // Post-await writes use valid(token) plus closing; layout cleanup invalidates
  // mounted and generation. The rule does not follow those helper/ref guards.
  // react-doctor-disable-next-line react-doctor/no-set-state-after-await-in-effect
  useEffect(() => {
    if (!open) void beginClose()
    else if (closing.current) void beginOpen()
    return () => {
      // Invalidate awaited preparation when history reverses this effect.
      invalidatePreparation()
    }
  }, [open])
  function handleView({ index: nextIndex }: { index: number }) {
    if (closing.current) return
    if (previousIndex.current !== nextIndex) {
      previousIndex.current = nextIndex
      resumeTime.current = undefined
      cancelAnimations()
      removeLayer()
      const viewer = root()
      if (viewer) {
        viewer.style.opacity = '1'
        viewer.dataset.mosaicTransitionState = 'open'
      }
      busy.current = false
      setPhase('open')
    }
    if (document.activeElement === document.body) controller.current?.focus()
    if (latest.current.open && nextIndex !== latest.current.index)
      latest.current.onIndexChange(nextIndex)
  }
  function requestClose() {
    if (latest.current.open) latest.current.onRequestClose()
  }
  return {
    controller,
    phase,
    reducedMotion,
    beginOpen,
    handleView,
    requestClose,
  }
}
