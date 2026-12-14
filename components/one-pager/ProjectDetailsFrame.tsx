import type { ComponentPropsWithoutRef } from 'react'
import type { MosaicProject } from '../mosaic/types'
import { ProjectCaptionHeading, type ProjectCaptionContent } from './ProjectCaption'
import { useProjectGroups } from './PageCopy'
import { ProjectDetailsSheetHeader, type ProjectDetailsSheet } from './ProjectDetailsSheet'
import styles from './ProjectDetailsDock.module.css'

export function ProjectDetailsFrame({
  project,
  intro,
  elasticSlideGap,
  sheet,
  scrollId,
  children,
  ...props
}: ComponentPropsWithoutRef<'aside'> & {
  project: MosaicProject
  intro?: ProjectCaptionContent
  elasticSlideGap?: boolean
  sheet?: ProjectDetailsSheet
  scrollId?: string
}) {
  const category = useProjectGroups().find(group => group.projects.some(id => id === project.id))
  return (
    <aside
      {...props}
      className={styles.dock}
      data-sheet={sheet && (sheet.full ? 'full' : 'preview')}
      data-elastic-slide-gap={elasticSlideGap || undefined}
    >
      <ProjectDetailsSheetHeader sheet={sheet} controls={scrollId}>
        <ProjectCaptionHeading
          heading="h2"
          project={project}
          category={category?.title}
          content={intro}
          inert={sheet && !sheet.full}
        />
      </ProjectDetailsSheetHeader>
      {children ?? <div className={styles.scroll} />}
    </aside>
  )
}
