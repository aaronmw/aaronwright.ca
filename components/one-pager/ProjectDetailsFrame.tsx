import { cn } from '@/lib/cn'
import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from 'react'
import { MosaicProjectLink } from '../mosaic/MosaicProjectLink'
import type { MosaicProject } from '../mosaic/types'
import { ScrollViewport } from '../mosaic/ScrollViewport'
import {
  ProjectCaptionHeading,
  ProjectCaptionSummary,
  type ProjectCaptionContent,
} from './ProjectCaption'
import { useProjectGroups } from './PageCopy'
import {
  ProjectDetailsSheetHeader,
  type DetailsLayout,
  type ProjectDetailsSheet,
} from './ProjectDetailsSheet'
import styles from './ProjectDetailsDock.module.css'

function ProjectDetailsScroll({ className, ...props }: ComponentProps<typeof ScrollViewport>) {
  return (
    <ScrollViewport
      {...props}
      className={cn(styles.scroll, 'overflow-auto overscroll-contain', className)}
    />
  )
}

export function ProjectDetailsFrame({
  project,
  intro,
  elasticSlideGap,
  layout,
  sheet,
  toolbar,
  scrollProps,
  children,
  ...props
}: ComponentPropsWithoutRef<'aside'> & {
  project: MosaicProject
  intro?: ProjectCaptionContent
  elasticSlideGap?: boolean
  layout: DetailsLayout
  sheet?: ProjectDetailsSheet
  toolbar?: ReactNode
  scrollProps?: Omit<ComponentProps<typeof ScrollViewport>, 'children' | 'className'>
}) {
  const split = layout === 'split'
  const preview = sheet && sheet.position !== 'full'
  const collapsed = sheet?.position === 'collapsed'
  const category = useProjectGroups().find((group) =>
    group.projects.some((id) => id === project.id),
  )
  const scrollId = scrollProps?.id
  const introId = split && scrollId ? `${scrollId}-intro` : undefined
  const copy = (
    <div className={cn(styles.copy, 'grid gap-y-(--dock-gap) text-copy leading-copy font-copy')}>
      <ProjectCaptionSummary project={project} content={intro} />
      {project.url && <MosaicProjectLink projectId={project.id} href={project.url} title={project.title} />}
    </div>
  )
  return (
    <aside
      {...props}
      className={cn(
        styles.dock,
        'pointer-events-auto size-full min-h-0 min-w-0 overflow-clip bg-portfolio-surface text-start text-portfolio-text select-text',
      )}
      data-sheet={sheet?.position}
      data-layout={layout}
      data-elastic-slide-gap={(layout === 'tree' && elasticSlideGap) || undefined}
    >
      <div className={cn(styles.content, 'grid size-full min-w-0 justify-end')}>
        <ProjectDetailsSheetHeader sheet={sheet} controls={introId ? `${introId} ${scrollId}` : scrollId}>
          <ProjectCaptionHeading
            heading="h2"
            project={project}
            category={category?.title}
            content={intro}
            inert={preview}
          />
        </ProjectDetailsSheetHeader>
        {toolbar}
        {split && (
          <ProjectDetailsScroll id={introId} inert={preview || scrollProps?.inert}>
            {copy}
          </ProjectDetailsScroll>
        )}
        <ProjectDetailsScroll key={layout} {...scrollProps} inert={collapsed || scrollProps?.inert} className={styles.detailsPane}>
          {!split && !preview && children != null && copy}
          {children}
        </ProjectDetailsScroll>
      </div>
    </aside>
  )
}
