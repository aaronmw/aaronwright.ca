import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { projectSlideNotes, projectSlideTitle } from '../mosaic/projectSlides'
import type {
  ComparisonState,
  MosaicMedia,
  MosaicProject,
} from '../mosaic/types'
import type {
  MosaicViewerProps,
  RenderDetailTitleEditor,
} from '../mosaic/useMosaicViewerTransition'
import {
  PortfolioMarkdown,
  PortfolioParagraph,
} from '../portfolio/presentation/PortfolioText'
import { finalProjectLabel } from '../portfolio/presentation/actionFaces'
import styles from './ProjectDetailsDock.module.css'
import { detailReadingOrder, slideOpeningIndex } from './detailReadingOrder'

/** Follow the live portfolio order, including across categories and back to
 * the first project. Return null so a lone project has no empty action row. */
export function nextProjectAction(viewer: MosaicViewerProps, full: boolean) {
  const navigation = viewer.projectNavigation
  if (!navigation) return null
  const projects = navigation.projects.filter((project) => project.media.length)
  const current = projects.findIndex((project) => project.id === viewer.project.id)
  if (current < 0 || projects.length < 2) return null
  const nextIndex = (current + 1) % projects.length
  const next = projects[nextIndex]
  return (
    <MosaicViewerButton
      action="next-project"
      authoredLabel={nextIndex === 0 ? finalProjectLabel.default : undefined}
      className="ms-auto h-auto min-h-control max-w-full"
      onClick={(event) => {
        const stops = detailReadingOrder(next.media)
        const opening = stops[slideOpeningIndex(stops, 0)]
        navigation.select(next, {
          mediaId: next.media[0].id,
          scope: opening.scope,
          full,
        }, event.detail === 0)
      }}
    />
  )
}

export type DetailTitle = {
  title: string
  editor?: RenderDetailTitleEditor
  targetId?: string
}

export function detailTitle(
  viewer: Pick<MosaicViewerProps, 'renderDetailTitle'>,
  project: MosaicProject,
  media: MosaicMedia,
  side?: ComparisonState,
): DetailTitle {
  const title = projectSlideTitle(media, side)
  return viewer.renderDetailTitle?.(project, media, side, title) ?? { title }
}

export function DetailNote({
  children,
  action,
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className={cn(styles.note, 'leading-copy')}>
      <div className="portfolio-markdown">
        {children}
        {action && (
          <PortfolioParagraph className={cn(styles.readingLine, 'flex flex-wrap gap-stroke')}>
            {action}
          </PortfolioParagraph>
        )}
      </div>
    </div>
  )
}

export function SlideNote({
  viewer,
  media,
  phase,
  action,
}: {
  viewer: MosaicViewerProps
  media: MosaicMedia
  phase: ComparisonState
  action?: ReactNode
}) {
  const note = viewer.renderNote?.(viewer.project, media, phase)
  return (
    <DetailNote action={action}>
      {note?.editor ?? (
        <PortfolioMarkdown>
          {note?.markdown ?? projectSlideNotes(viewer.project, media, phase)}
        </PortfolioMarkdown>
      )}
    </DetailNote>
  )
}
