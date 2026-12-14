import { cn } from '@/lib/cn'
import type { ReactNode } from 'react'
import styles from './ProjectViewerShell.module.css'

export type ProjectViewerLayout = {
  expanded: boolean
  sheetFull?: boolean
  details: ReactNode
  controls?: ReactNode
}

export function ProjectViewerShell({
  expanded,
  sheetFull,
  details,
  controls,
  children,
}: ProjectViewerLayout & { children: ReactNode }) {
  return (
    <div
      className={cn(styles.shell, 'grid size-full')}
      data-expanded={expanded}
    >
      <div
        className={cn(styles.stage, 'relative min-h-0 min-w-0 overflow-hidden')}
        data-project-viewer-stage
        inert={sheetFull}
      >
        {children}
        {controls}
      </div>
      <div className={cn(styles.details, 'grid min-h-0 min-w-0')}>{details}</div>
    </div>
  )
}
