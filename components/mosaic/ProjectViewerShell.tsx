import type { ReactNode } from 'react'
import styles from './ProjectViewerShell.module.css'

export type ProjectViewerLayout = {
  expanded: boolean
  details: ReactNode
  controls?: ReactNode
}

export function ProjectViewerShell({
  expanded,
  details,
  controls,
  children,
}: ProjectViewerLayout & { children: ReactNode }) {
  return (
    <div
      className={styles.shell}
      data-expanded={expanded}
    >
      <div
        className={styles.stage}
        data-project-viewer-stage
      >
        {children}
        {controls}
      </div>
      <div className={styles.details}>{details}</div>
    </div>
  )
}
