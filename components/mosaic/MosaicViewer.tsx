'use client'

import { useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import { cn } from '@/lib/cn'
import { mosaicFont } from '@/lib/mosaicFonts'
import Lightbox, { isImageSlide, type SlideImage, type ZoomRef } from 'yet-another-react-lightbox'
import Video from 'yet-another-react-lightbox/plugins/video'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import 'yet-another-react-lightbox/styles.css'
import { MosaicFullscreenImage } from './MosaicFullscreenImage'
import {
  useMosaicViewerTransition,
  type MosaicViewerProps,
} from './useMosaicViewerTransition'
import { useMosaicOriginPoster } from './useMosaicOriginPoster'
import styles from './MosaicViewer.module.css'
import theme from './MosaicTheme.module.css'
import { MosaicVideoControls } from './MosaicVideoControls'
import treatment from './mediaTreatment.module.css'
import { MosaicMediaClip } from './MosaicMediaClip'
import { MosaicComparison } from './MosaicComparison'
import { MosaicZoomImage } from './MosaicZoomImage'
import { MosaicScrollingImage } from './MosaicScrollingImage'
import { hasSlideFilmstrip, projectViewerSlides } from './projectSlides'
import { useViewerAnnotations } from './ViewerAnnotations'
import { MosaicViewerChrome, MosaicViewerToolbar } from './MosaicViewerChrome'
import { MosaicSlideNavigation } from './MosaicSlideNavigation'
import { comparisonPreviewStyle } from '../gallery/settings'
import { useMosaicViewerInput } from './useMosaicViewerInput'
import { useMotionMs } from '../portfolio/presentation/PortfolioMotion'
import { useMosaicViewerComparison } from './useMosaicViewerComparison'
import { prepareNotesClose, type NotesExitHandle } from './notesPresentation'

import { ActionSlideScope } from '../one-pager/ActionScope'
import { ProjectDetailsDock } from '../one-pager/ProjectDetailsDock'
import { useProjectDetailsLayout } from '../one-pager/ProjectDetailsSheet'
import { useProjectReading } from '../one-pager/useProjectReading'
import { ProjectViewerLayoutContext, ProjectViewerLayoutPlugin } from './projectViewerLayoutPlugin'

// Zoom must wrap the image renderer directly so it receives the current scale.
const viewerPlugins = [Zoom, Video]
const dockedViewerPlugins = [...viewerPlugins, ProjectViewerLayoutPlugin]

function viewerClassName(
  hasBottomControls: boolean,
  phase: 'opening' | 'open' | 'closing',
) {
  const phaseClass = {
    opening: styles.opening,
    open: '',
    closing: styles.closing,
  }
  return cn(
    styles.root,
    theme.scope,
    theme.viewerControls,
    mosaicFont.className,
    treatment.surface,
    hasBottomControls && styles.withBottomControls,
    phaseClass[phase],
  )
}

/** Keep every carousel position for long jumps, but only fetch full-size
 * artwork on approach. Never swap out the departing slide mid-animation. */
function ViewerSlide({ near, children }: { near: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(near)
  if (near && !mounted) setMounted(true)
  return mounted ? children : <MediaPlaceholder active={false} />
}

export function MosaicViewer(props: MosaicViewerProps) {
  const swipe = useMotionMs('viewerSwipe')
  const navigate = useMotionMs('viewerNavigation')
  const zoom = useMotionMs('viewerZoom')
  const { project, index, open } = props
  const [fullscreen, setFullscreen] = useState<{
    image: SlideImage
    opener: HTMLButtonElement
  } | null>(null)
  const openImage = props.dockedDetails
    ? (image: SlideImage, opener: HTMLButtonElement) => setFullscreen({ image, opener })
    : undefined
  const [imageZoomed, setImageZoomed] = useState(false)
  const { sheet, layout } = useProjectDetailsLayout(Boolean(props.dockedDetails), props.initialDestination?.full)
  const sheetFull = sheet?.position === 'full'
  const zoomRef = useRef<ZoomRef>(null)
  const zoomButton = useRef<HTMLButtonElement>(null)
  const media = project.media[index]
  const navigation = hasSlideFilmstrip(props)
  const { split, splitFor, changeComparison, releaseComparison, selectPhase, grabComparison, revealBefore, prepareClose, handoffComparison } =
    useMosaicViewerComparison(props)
  const notes = useRef<NotesExitHandle>(null)
  const prepareExit =
    props.notesPresentation === 'gallery'
      ? (signal: AbortSignal) =>
          prepareNotesClose(signal, notes.current, prepareClose)
      : prepareClose
  // Image/portrait transitions use the canvas directly. Only a video needs an
  // encoded poster URL; encoding a hovered portrait adds synchronous readback.
  const originPoster = useMosaicOriginPoster(
    project.media[0]?.video ? props.origin : null,
  )
  const {
    controller,
    phase,
    reducedMotion,
    beginOpen,
    handleView,
    requestClose,
  } = useMosaicViewerTransition(
    props, prepareExit, handoffComparison,
    sheetFull ? () => sheet.setPosition('preview') : undefined,
  )

  const slides = projectViewerSlides(
    project,
    index,
    open && phase === 'open' && !reducedMotion,
    originPoster,
  )
  // Declare this first so React Compiler refreshes the handler when opening ends.
  const unavailable = !open || phase !== 'open'
  function selectSlide(next: number) {
    if (!navigation || unavailable || next < 0 || next >= slides.length) return
    if (next > index) controller.current?.next({ count: next - index })
    else if (next < index) controller.current?.prev({ count: index - next })
  }

  function resetZoom() {
    const zoom = zoomRef.current
    if (zoom && zoom.zoom > 1) zoom.changeZoom(1)
  }
  function showDetails() {
    resetZoom()
    if (sheet && !sheetFull) sheet.setPosition('full')
  }
  const annotations = useViewerAnnotations({
    media,
    enabled: Boolean(props.dockedDetails && !unavailable),
    authoring: Boolean(props.viewerTools),
    reveal: selectPhase,
    openDock: showDetails,
    request: props.annotationRequest,
    finishRequest: props.finishAnnotationRequest,
  })
  const reading = useProjectReading({
    viewer: props,
    phase: split.readingSide ?? split.state,
    annotation: annotations.selected,
    disabled: unavailable,
    onNavigate: resetZoom,
    selectSlide,
    selectPhase,
    selectAnnotation: annotations.select,
    clearAnnotation: annotations.clear,
  })
  const browse = props.projectNavigation?.browse
  const browseProjects = browse && ((opener: HTMLButtonElement) => browse({
    opener,
    active: {
      project, index, position: reading.position, full: sheetFull,
      navigate(destination) {
        if (sheet?.position === 'collapsed') sheet.setPosition('preview', false)
        reading.navigate(destination)
      },
    },
  }))
  const input = useMosaicViewerInput(
    navigation || !media.video,
    Boolean(props.projectSlides && unavailable),
  )
  const controls = (
    <MosaicViewerChrome
      viewer={props}
      notesRef={notes}
      notesVisible={phase === 'open'}
      split={split}
      disabled={unavailable}
      tools={!unavailable && props.viewerTools?.({ project, media, reveal: selectPhase, getVideo: annotations.getVideo, targets: annotations.targets })}
    />
  )
  const filmstrip = navigation && (
    <MosaicSlideNavigation
      style={comparisonPreviewStyle(props)}
      media={project.media}
      index={index}
      disabled={unavailable}
      zoomed={imageZoomed}
      reading={props.dockedDetails ? reading : undefined}
      onThumbnail={sheetFull ? () => sheet.setPosition('preview', false) : undefined}
      select={selectSlide}
    />
  )
  const lightbox = (
    <Lightbox
      open
      close={requestClose}
      index={index}
      slides={slides}
      plugins={props.dockedDetails ? dockedViewerPlugins : viewerPlugins}
      className={viewerClassName(navigation, phase)}
      portal={{
        root: props.directPortal,
        container: {
          'data-direct-entry': props.directPortal ? '' : undefined,
          'data-controls-ready': !unavailable,
          'data-image-zoomed': imageZoomed || undefined,
          'data-overlay-icons': project.overlayIconTone ?? 'dark',
          'style': project.viewerAccentStyle ?? project.accentStyle,
          ...input,
        } as HTMLAttributes<HTMLDivElement>,
      }}
      controller={{
        ref: controller,
        closeOnEscape: false,
        closeOnBackdropClick: false,
        closeOnPullDown: false,
        closeOnPullUp: false,
        disableSwipeNavigation: !navigation || unavailable,
        touchAction: slides[index]?.type === 'scrolling-image' ? 'pan-y' : 'none',
      }}
      carousel={{
        finite: true,
        // A filmstrip jump animates across every slide between the two thumbnails.
        preload: navigation ? slides.length - 1 : 0,
        padding: 0,
        spacing: 0,
      }}
      animation={{
        fade: 0,
        swipe: reducedMotion ? 0 : swipe,
        navigation: reducedMotion ? 0 : navigate,
        zoom: reducedMotion ? 0 : zoom,
      }}
      zoom={{
        ref: zoomRef,
        maxZoomPixelRatio: 2,
        pinchZoomV4: true,
        // The image button owns clicks and taps. Zoom owns panning and pinching.
        doubleClickDelay: 0,
        doubleTapDelay: 0,
      }}
      toolbar={{ buttons: ['close'] }}
      render={{
        controls: () => (props.dockedDetails ? null : <>{controls}{filmstrip}</>),
        buttonZoom: () => null,
        slide: ({ slide, offset, rect, zoom = 1 }) => {
          const active = offset === 0 && slides[index] === slide
          if (slide.type === 'scrolling-image') {
            return (
              <MosaicScrollingImage
                image={slide.image}
                rect={rect}
                offset={offset}
                open={open}
                disabled={unavailable || !active}
                onOpen={openImage}
              >
                {active && annotations.frame}
              </MosaicScrollingImage>
            )
          }
          if (isImageSlide(slide)) {
            return (
              <MosaicZoomImage
                slide={slide}
                rect={rect}
                offset={offset}
                onOpen={imageZoomed ? undefined : openImage}
                zoomRef={zoomRef}
                buttonRef={offset === 0 ? zoomButton : undefined}
                zoomed={offset === 0 && zoom > 1}
                disabled={unavailable || offset !== 0}
              >
                {active && annotations.frame}
              </MosaicZoomImage>
            )
          }
          const media = project.media[slides.indexOf(slide)]
          if (!media?.comparison) return undefined
          const position = splitFor(media.id)
          return (
            <MosaicComparison
              key={media.id}
              comparison={media.comparison}
              interactive
              maxTilt={props.comparisonTilt}
              dividerFade={props.dividerFade}
              dividerAngle={props.dividerAngle}
              hitboxWidth={props.dividerHitboxWidth}
              value={position.value}
              logoOffset={position.logoOffset}
              openingSkew={position.skew}
              hoverPaused={Boolean(!open || fullscreen || sheetFull)}
              onOpenImage={openImage}
              onChange={changeComparison}
              onRelease={releaseComparison}
              frameOverlay={active && annotations.comparisonFrame}
              renderSideOverlay={active ? annotations.renderSide : undefined}
              onGrab={() => { annotations.clear(); grabComparison() }}
              onInteractiveReady={props.dockedDetails ? revealBefore : undefined}
              disabled={unavailable || !active}
              effectEnabled={phase === 'open' && active}
            />
          )
        },
        slideContainer: ({ slide, children }) => {
          const slideIndex = slides.indexOf(slide)
          const item = project.media[slideIndex]
          return (
            <ViewerSlide near={Math.abs(slideIndex - index) <= 1}>
              <MosaicMediaClip clip={item?.clip}>
                {process.env.NODE_ENV === 'development'
                  ? <ActionSlideScope.Provider value={item?.id}>{children}</ActionSlideScope.Provider>
                  : children}
                {item?.video && slideIndex === index && annotations.frame}
              </MosaicMediaClip>
            </ViewerSlide>
          )
        },
        slideFooter: ({ slide }) =>
          slide.type === 'video' &&
          slide.sources.some(
            source => source.src === project.media[index].src,
          ) ? (
            <MosaicVideoControls
              key={project.media[index].id}
              label={project.media[index].alt}
              fadeOut={media.viewerFadeOut ? media.segments?.at(-1) : undefined}
              disabled={unavailable}
            />
          ) : null,
        // The full details sheet hosts the toolbar while the media stage is inert.
        buttonClose: () => sheetFull ? null : (
          <MosaicViewerToolbar key="close" ready={!unavailable} close={requestClose}
            browse={browseProjects} />
        ),
        buttonPrev: () => null,
        buttonNext: () => null,
      }}
      labels={{
        Lightbox: `${project.title} image viewer`,
      }}
      on={{
        entering: beginOpen,
        view: view => {
          setImageZoomed(false)
          handleView(view)
        },
        zoom: ({ zoom }) => {
          const zoomed = zoom > 1
          if (zoomed && !imageZoomed && document.activeElement?.closest('[data-filmstrip]')) {
            // Keep a focused arrow or thumbnail from disappearing under the user.
            if (zoomButton.current) zoomButton.current.focus({ preventScroll: true })
            else controller.current?.focus()
          }
          setImageZoomed(zoomed)
        },
      }}
    />
  )
  if (!props.dockedDetails) return lightbox
  return (
    <ProjectViewerLayoutContext.Provider value={{
      expanded: !imageZoomed,
      sheetFull,
      filmstrip,
      controls: <>
        {controls}
        {open && fullscreen && (
          <MosaicFullscreenImage
            {...fullscreen}
            scrolling={media.imageLayout === 'scroll'}
            reducedMotion={reducedMotion}
            hoverImage={fullscreen.image.src === media.comparison?.after.src ? media.comparison.after : undefined}
            close={() => setFullscreen(null)}
          />
        )}
      </>,
      details: (
        <ProjectDetailsDock
          viewer={props}
          reading={reading}
          sheet={sheet}
          layout={layout}
          browseProjects={browseProjects}
          expanded={!imageZoomed}
          disabled={unavailable}
          phase={layout === 'tree' ? split.state : split.readingSide ?? split.state}
          annotation={annotations.selected}
          readyAnnotationRequest={props.annotationRequest && !unavailable && !imageZoomed && (
            props.annotationRequest.scope === 'slide' ||
            (split.state === props.annotationRequest.scope && (
              split.state === 'before' ? split.value === 100 && split.logoOffset === 1 : split.value === 0 && split.logoOffset === -1
            ))
          ) ? props.annotationRequest : undefined}
          selectAnnotation={annotations.select}
          clearAnnotation={annotations.clear}
          selectSlide={selectSlide}
          selectPhase={selectPhase}
        />
      ),
    }}>
      {process.env.NODE_ENV === 'development'
        ? <ActionSlideScope.Provider value={media.id}>{lightbox}</ActionSlideScope.Provider>
        : lightbox}
    </ProjectViewerLayoutContext.Provider>
  )
}
