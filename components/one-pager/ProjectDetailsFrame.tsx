import { cn } from '@/lib/cn'
import type { ComponentProps, ComponentPropsWithoutRef } from 'react'
import type { MosaicProject } from '../mosaic/types'
import {
  ProjectCaptionHeading,
  type ProjectCaptionContent,
} from './ProjectCaption'
import { useProjectGroups } from './PageCopy'
import {
  ProjectDetailsSheetHeader,
  type ProjectDetailsSheet,
} from './ProjectDetailsSheet'
import styles from './ProjectDetailsDock.module.css'

export function ProjectDetailsScroll(props: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={cn(
        styles.scroll,
        'min-h-0 min-w-0 overflow-auto overscroll-contain',
      )}
    />
  )
}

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
  const category = useProjectGroups().find((group) =>
    group.projects.some((id) => id === project.id),
  )
  return (
    <aside
      {...props}
      className={cn(
        styles.dock,
        'pointer-events-auto grid size-full min-h-0 min-w-0 justify-end overflow-clip bg-portfolio-surface text-start text-portfolio-text select-text',
      )}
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
      {children ?? <ProjectDetailsScroll />}
    </aside>
  )
}
