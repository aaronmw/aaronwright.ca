'use client'

import { createContext, useContext, type ReactNode } from 'react'
import {
  createModule,
  MODULE_CONTROLLER,
  type Plugin,
} from 'yet-another-react-lightbox'
import {
  ProjectViewerShell,
  type ProjectViewerLayout,
} from './ProjectViewerShell'

export const ProjectViewerLayoutContext =
  createContext<ProjectViewerLayout | null>(null)

function Layout({ children }: { children?: ReactNode }) {
  const layout = useContext(ProjectViewerLayoutContext)
  if (!layout) return children
  return <ProjectViewerShell {...layout}>{children}</ProjectViewerShell>
}

const layoutModule = createModule('project-viewer-layout', Layout)

/** Keep the dock in YARL’s modal while its controller measures only the media pane. */
export const ProjectViewerLayoutPlugin: Plugin = ({ addParent }) => {
  addParent(MODULE_CONTROLLER, layoutModule)
}
