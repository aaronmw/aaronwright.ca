import type { ReactNode } from 'react'
import type { MosaicProject } from '../mosaic/types'
import { PortfolioInlineMarkdown, PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { projectHeadingTarget, useTuningTarget } from './tuningTargets'
import styles from './OnePager.module.css'

export type ProjectCaptionContent = {
  title: ReactNode
  category: ReactNode
  summary: ReactNode
}

type CaptionProps = {
  project: MosaicProject
  category?: string
  content?: ProjectCaptionContent
  heading: 'h2' | 'h3'
  titleId?: string
  summaryId?: string
  inert?: boolean
}

export function ProjectCaptionHeading({
  project,
  category,
  content,
  heading: Heading,
  titleId,
  inert,
}: CaptionProps) {
  const target = useTuningTarget(projectHeadingTarget(project.id))
  return (
    <header className={styles.projectHeading} inert={inert}>
      {(content?.category || category) && (
        <p className={styles.projectType}>
          {content?.category ?? <PortfolioInlineMarkdown>{category ?? ''}</PortfolioInlineMarkdown>}
        </p>
      )}
      <Heading {...target} id={titleId} className={styles.projectTitle}>
        {content?.title ?? <PortfolioInlineMarkdown>{project.title}</PortfolioInlineMarkdown>}
      </Heading>
    </header>
  )
}

export function ProjectCaptionSummary({
  project,
  content,
  summaryId,
}: Pick<CaptionProps, 'project' | 'content' | 'summaryId'>) {
  return (
    <div id={summaryId} className={styles.summary}>
      {content?.summary ?? <PortfolioMarkdown>{project.summary}</PortfolioMarkdown>}
    </div>
  )
}

export function ProjectCaption(props: CaptionProps) {
  return (
    <>
      <ProjectCaptionHeading {...props} />
      <ProjectCaptionSummary {...props} />
    </>
  )
}
