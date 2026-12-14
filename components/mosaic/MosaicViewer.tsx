'use client'

import { useRef, useState, type HTMLAttributes } from 'react'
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
import { hasSlideFilmstrip, projectViewerSlides } from './projectSlides'
import { useViewerAnnotations } from './ViewerAnnotations'
import { MosaicViewerChrome, MosaicViewerToolbar } from './MosaicViewerChrome'
import { useMosaicViewerInput } from './useMosaicViewerInput'
import { useMotionMs } from '../portfolio/presentation/PortfolioMotion'
import { useMosaicViewerComparison } from './useMosaicViewerComparison'
import { prepareNotesClose, type NotesExitHandle } from './notesPresentation'

import { ProjectDetailsDock } from '../one-pager/ProjectDetailsDock'
import { useProjectDetailsSheet } from '../one-pager/ProjectDetailsSheet'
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

export function MosaicViewer(props: MosaicViewerProps) {
  const swipe = useMotionMs('viewerSwipe')
  const navigate = useMotionMs('viewerNavigation')
  const zoom = useMotionMs('viewerZoom')
  const { project, index, open } = props
  const [fullscreenImage, setFullscreenImage] = useState<SlideImage | null>(null)
  const [imageZoomed, setImageZoomed] = useState(false)
  const sheet = useProjectDetailsSheet(Boolean(props.dockedDetails))
  const zoomRef = useRef<ZoomRef>(null)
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
    sheet?.full ? () => sheet.setFull(false) : undefined,
  )

  const slides = projectViewerSlides(
    project,
    index,
    open && phase === 'open' && !reducedMotion,
    originPoster,
  )
  function selectSlide(next: number) {
    if (!navigation || unavailable || next < 0 || next >= slides.length) return
    if (next > index) controller.current?.next({ count: next - index })
    else if (next < index) controller.current?.prev({ count: index - next })
  }

  const unavailable = !open || phase !== 'open'
  function showDetails() {
    const zoom = zoomRef.current
    if (zoom && zoom.zoom > 1) zoom.changeZoom(1)
    if (sheet && !sheet.full) sheet.setFull(true)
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
          'data-interactive-pop': 'off',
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
        controls: () => (props.dockedDetails ? null : controls),
        buttonZoom: () => null,
        slide: ({ slide, offset, rect, zoom = 1 }) => {
          if (isImageSlide(slide)) {
            return (
              <MosaicZoomImage
                slide={slide}
                rect={rect}
                offset={offset}
                onOpen={props.dockedDetails && !imageZoomed ? setFullscreenImage : undefined}
                zoomRef={zoomRef}
                zoomed={offset === 0 && zoom > 1}
                disabled={unavailable || offset !== 0}
              >
                {offset === 0 && slides[index] === slide && annotations.frame}
              </MosaicZoomImage>
            )
          }
          const media = project.media[slides.indexOf(slide)]
          if (!media?.comparison) return undefined
          const active = offset === 0 && slides[index] === slide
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
              hoverPaused={Boolean(!open || fullscreenImage || sheet?.full)}
              onOpenImage={props.dockedDetails ? setFullscreenImage : undefined}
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
            <MosaicMediaClip clip={item?.clip}>
              {children}
              {item?.video && slideIndex === index && annotations.frame}
            </MosaicMediaClip>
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
              disabled={unavailable}
            />
          ) : null,
        buttonClose: () => (
          <MosaicViewerToolbar key="close" ready={!unavailable} close={requestClose} />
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
        zoom: ({ zoom }) => setImageZoomed(zoom > 1),
      }}
    />
  )
  if (!props.dockedDetails) return lightbox
  return (
    <ProjectViewerLayoutContext.Provider value={{
      expanded: !imageZoomed,
      sheetFull: sheet?.full,
      controls: <>
        {controls}
        {open && fullscreenImage && (
          <MosaicFullscreenImage
            image={fullscreenImage}
            hoverImage={fullscreenImage.src === media.comparison?.after.src ? media.comparison.after : undefined}
            close={() => setFullscreenImage(null)}
          />
        )}
      </>,
      details: (
        <ProjectDetailsDock
          viewer={props}
          sheet={sheet}
          expanded={!imageZoomed}
          disabled={unavailable}
          phase={split.state}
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
      {lightbox}
    </ProjectViewerLayoutContext.Provider>
  )
}
