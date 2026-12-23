import { cn } from '@/lib/cn'
import type { ReactNode } from 'react'
import type { MosaicProject } from '../mosaic/types'
import {
  PortfolioInlineMarkdown,
  PortfolioMarkdown,
} from '../portfolio/presentation/PortfolioText'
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
  const hasCategory = Boolean(content?.category || category)
  const title = content?.title ?? <PortfolioInlineMarkdown>{project.title}</PortfolioInlineMarkdown>
  return (
    <header
      className={cn(styles.projectHeading, 'grid grid-cols-1 gap-y-logo-half')}
      inert={inert}
    >
      {hasCategory && (
        <p
          className={cn(
            styles.projectType,
            'text-category font-normal tracking-[0.05em] uppercase',
          )}
        >
          {content?.category ?? (
            <PortfolioInlineMarkdown>{category ?? ''}</PortfolioInlineMarkdown>
          )}
        </p>
      )}
      <Heading
        {...target}
        id={titleId}
        className={cn(
          'm-0 mb-(--caption-trim) text-project-heading leading-[1.2] font-heading text-balance',
          hasCategory && 'mt-(--caption-trim)',
        )}
      >
        {title}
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
      {content?.summary ?? (
        <PortfolioMarkdown>{project.summary}</PortfolioMarkdown>
      )}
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
