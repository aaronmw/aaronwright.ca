import type { Slide } from 'yet-another-react-lightbox'
import { isMediaDrag } from '../portfolio/presentation/mediaGesture'
import { comparisonBlurb, type comparisonState } from './comparison'
import type { ComparisonState, MosaicMedia, MosaicProject } from './types'
import type { MosaicViewerProps } from './useMosaicViewerTransition'

export type ScrollingImageSlide = {
  type: 'scrolling-image'
  image: Pick<MosaicMedia, 'src' | 'alt' | 'width' | 'height'>
}

declare module 'yet-another-react-lightbox' {
  interface SlideTypes {
    comparison: { type: 'comparison' }
    'scrolling-image': ScrollingImageSlide
  }
}

export function hasSlideFilmstrip({ project, projectSlides }: Pick<MosaicViewerProps, 'project' | 'projectSlides'>) {
  return Boolean(projectSlides && project.media.length > 1)
}

export const phaseLabels: Record<ComparisonState, string> = {
  before: 'Before',
  midpoint: 'Midpoint',
  after: 'After',
}

/** The missing-title label is display copy only. Editors start with an empty field. */
export function slideTitleSource(media: MosaicMedia, phase?: ComparisonState) {
  if (phase) return media.phaseTitles?.[phase]?.trim() || phaseLabels[phase]
  return media.title?.trim() ?? ''
}

export function projectSlideTitle(
  media: MosaicMedia,
  phase?: ComparisonState,
  title = slideTitleSource(media, phase),
) {
  return title.trim() || (phase ? phaseLabels[phase] : 'Missing field: Title')
}

export function projectSlideNotes(
  project: MosaicProject,
  media: MosaicMedia,
  state: ReturnType<typeof comparisonState>,
) {
  return media.comparison
    ? media.comparisonBlurbs?.[state] ?? comparisonBlurb(project, state)
    : media.description?.trim() || project.longSummary || ''
}

export function projectViewerSlides(
  project: MosaicProject,
  index: number,
  playing: boolean,
  originPoster?: string | null,
): Slide[] {
  return project.media.map((media, mediaIndex) => {
    // Custom slides own their gestures. Only ordinary images get Zoom.
    if (media.comparison) return { type: 'comparison' }
    if (!media.video) {
      const { src, alt, width, height } = media
      const image = { src, alt, width, height }
      return media.imageLayout === 'scroll' ? { type: 'scrolling-image', image } : image
    }
    return {
      type: 'video',
      width: media.width,
      height: media.height,
      poster:
        mediaIndex === 0 ? (originPoster ?? media.poster) : media.poster,
      sources:
        mediaIndex === index
          ? [
              {
                src: media.src,
                type: /\.webm(?:$|[?#])/i.test(media.src)
                  ? 'video/webm'
                  : 'video/mp4',
              },
            ]
          : [],
      autoPlay: mediaIndex === index && playing,
      muted: true,
      playsInline: true,
      controls: false,
      loop: false,
      preload: 'none',
    }
  })
}

/** A drag or pinch can end with a synthetic click on the media. */
export function createSlideClickGuard() {
  let pointer: { id: number; x: number; y: number } | null = null
  let moved = false
  return {
    down(id: number, x: number, y: number, primary = true) {
      if (!primary) {
        moved = true
        return
      }
      pointer = { id, x, y }
      moved = false
    },
    move(id: number, x: number, y: number) {
      if (pointer?.id === id && isMediaDrag(x - pointer.x, y - pointer.y))
        moved = true
    },
    end(id: number, cancelled = false) {
      if (pointer?.id !== id) return
      moved ||= cancelled
      pointer = null
    },
    click(detail: number) {
      return detail !== 0 && moved
    },
  }
}
