import type { ReactNode } from 'react'
import type { MosaicProject } from '../mosaic/types'
import { PortfolioInlineMarkdown, PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import styles from './OnePager.module.css'

export type ProjectCaptionContent = {
  title: ReactNode
  category: ReactNode
  summary: ReactNode
}

export function ProjectCaption({
  project,
  category,
  content,
  heading: Heading,
  titleId,
  summaryId,
}: {
  project: MosaicProject
  category?: string
  content?: ProjectCaptionContent
  heading: 'h2' | 'h3'
  titleId?: string
  summaryId?: string
}) {
  return (
    <>
      <header className={styles.projectHeading}>
        <Heading id={titleId} className={styles.projectTitle}>
          {content?.title ?? <PortfolioInlineMarkdown>{project.title}</PortfolioInlineMarkdown>}
        </Heading>
        {(content?.category || category) && (
          <p className={styles.projectType}>
            {content?.category ?? <PortfolioInlineMarkdown>{category ?? ''}</PortfolioInlineMarkdown>}
          </p>
        )}
      </header>
      <div id={summaryId} className={styles.summary}>
        {content?.summary ?? <PortfolioMarkdown>{project.summary}</PortfolioMarkdown>}
      </div>
    </>
  )
}
