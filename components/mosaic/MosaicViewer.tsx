'use client'

import { useRef, type HTMLAttributes } from 'react'
import { mosaicFont } from '@/lib/mosaicFonts'
import Lightbox from 'yet-another-react-lightbox'
import Video from 'yet-another-react-lightbox/plugins/video'
import 'yet-another-react-lightbox/styles.css'
import { MosaicViewerButton as ViewerButton } from './MosaicViewerButton'
import { PortfolioIcon } from '../portfolio/presentation/PortfolioIcon'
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
import { MosaicAbout } from './MosaicAbout'
import { MosaicComparison } from './MosaicComparison'
import { projectViewerSlides } from './projectSlides'
import { MosaicViewerChrome } from './MosaicViewerChrome'
import { useMosaicViewerInput } from './useMosaicViewerInput'
import { portfolioMotion } from '@/lib/portfolioTokens'
import { useMosaicViewerComparison } from './useMosaicViewerComparison'
import { prepareNotesClose, type NotesExitHandle } from './notesPresentation'

function viewerClassName(
  about: boolean,
  navigation: boolean,
  phase: 'opening' | 'open' | 'closing',
) {
  const phaseClass = {
    opening: styles.opening,
    open: '',
    closing: styles.closing,
  }
  return [
    styles.root,
    theme.scope,
    mosaicFont.className,
    treatment.surface,
    about && styles.aboutViewer,
    navigation && styles.slidesViewer,
    phaseClass[phase],
  ]
    .filter(Boolean)
    .join(' ')
}

export function MosaicViewer(props: MosaicViewerProps) {
  const { project, index, open } = props
  const about = Boolean(project.about)
  const navigation = Boolean(
    props.projectSlides && !about && project.media.length > 1,
  )
  const { split, changeComparison, prepareClose } =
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
  } = useMosaicViewerTransition(props, prepareExit)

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
  const input = useMosaicViewerInput(
    navigation,
    Boolean(props.projectSlides && unavailable),
  )
  return (
    <Lightbox
      open
      close={requestClose}
      index={index}
      slides={slides}
      plugins={about ? [] : [Video]}
      className={viewerClassName(about, navigation, phase)}
      portal={{
        container: {
          'data-interactive-pop': 'off',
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
        preload: navigation ? 1 : 0,
        padding: 0,
        spacing: 0,
      }}
      animation={{
        fade: 0,
        swipe: reducedMotion ? 0 : portfolioMotion.viewerSwipe,
        navigation: reducedMotion ? 0 : portfolioMotion.viewerNavigation,
      }}
      toolbar={{ buttons: ['close'] }}
      render={{
        controls: () => (
          <MosaicViewerChrome
            viewer={props}
            notesRef={notes}
            notesVisible={phase === 'open'}
            split={split}
            disabled={unavailable}
            navigation={navigation}
            change={changeComparison}
            select={selectSlide}
          />
        ),
        slide: ({ slide, offset }) => {
          if (about) return <MosaicAbout project={project} />
          const media = project.media[slides.indexOf(slide)]
          if (!media?.comparison) return undefined
          return (
            <MosaicComparison
              comparison={media.comparison}
              interactive
              value={split.value}
              onChange={changeComparison}
              disabled={unavailable || offset !== 0}
              effectEnabled={phase === 'open' && offset === 0}
            />
          )
        },
        slideContainer: ({ slide, children }) => (
          <MosaicMediaClip clip={project.media[slides.indexOf(slide)]?.clip}>
            {children}
          </MosaicMediaClip>
        ),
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
          <ViewerButton
            key="close"
            label="Close viewer"
            onClick={requestClose}
          >
            <PortfolioIcon name="close" />
          </ViewerButton>
        ),
        buttonPrev: () => null,
        buttonNext: () => null,
      }}
      labels={{
        Lightbox: about ? project.title : `${project.title} image viewer`,
      }}
      on={{
        entering: beginOpen,
        view: handleView,
      }}
    />
  )
}
