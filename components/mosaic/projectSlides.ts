import type { Slide } from 'yet-another-react-lightbox'
import { comparisonBlurb, type comparisonState } from './comparison'
import type { ComparisonState, MosaicMedia, MosaicProject } from './types'

const phaseLabels: Record<ComparisonState, string> = {
  before: 'Before',
  midpoint: 'Midpoint',
  after: 'After',
}

export function projectSlideTitle(
  project: MosaicProject,
  media: MosaicMedia,
  phase?: ComparisonState,
  title = phase ? media.phaseTitles?.[phase] : media.title,
) {
  if (title?.trim()) return title.trim()
  if (phase) return phaseLabels[phase]
  const ordinal = project.media.findIndex(slide => slide.id === media.id) + 1
  return `Slide ${ordinal}`
}

export function projectSlideNotes(
  project: MosaicProject,
  media: MosaicMedia,
  state: ReturnType<typeof comparisonState>,
) {
  return media.comparison
    ? comparisonBlurb(project, state)
    : media.description?.trim() || project.longSummary || ''
}

export function projectViewerSlides(
  project: MosaicProject,
  index: number,
  playing: boolean,
  originPoster?: string | null,
): Slide[] {
  return project.media.map((media, mediaIndex) =>
    media.video
      ? {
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
      : {
          src: media.src,
          alt: media.alt,
          width: media.width,
          height: media.height,
        },
  )
}

/** A drag's synthetic click must never toggle the video it started on. */
export function createSlideClickGuard() {
  let pointer: { id: number; x: number; y: number } | null = null
  let moved = false
  return {
    down(id: number, x: number, y: number) {
      pointer = { id, x, y }
      moved = false
    },
    move(id: number, x: number, y: number) {
      if (pointer?.id === id && Math.hypot(x - pointer.x, y - pointer.y) > 6)
        moved = true
    },
    end(id: number, cancelled = false) {
      if (pointer?.id !== id) return
      moved ||= cancelled
      pointer = null
    },
    click(detail: number) {
      const suppress = detail !== 0 && moved
      moved = false
      return suppress
    },
  }
}
