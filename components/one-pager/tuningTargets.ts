import { useCallback, useContext } from 'react'
import { getPanelSurface } from '@aaronmw/dev-panel'
import { PageCopyContext } from './PageCopy'

export const heroTarget = 'intro.hero'
export const avatarTarget = 'intro.avatar'
export const introHeadlineTarget = 'intro.headline'
export const biographySectionTarget = 'intro.biography'
export const projectsHeadingTarget = 'projects.heading'
export const projectSectionTarget = (id: string) => `projects.${id}.section`
export const projectHeadingTarget = (id: string) => `projects.${id}.heading`
export const projectSlidesTarget = (id: string) => `projects.${id}.slides`
export const annotationTarget = (project: string, media: string, scope: string, note: string) =>
  `${project}/${media}/annotations/${scope}/${encodeURIComponent(note)}`

/** The package portals the page controls outside the portfolio panel. */
export function isTuningPopupTarget(target: EventTarget | null) {
  return process.env.NODE_ENV !== 'production' && getPanelSurface(target) === 'tune'
}

/** The dev package binds to the existing element, including each rendering of a project title. */
export function useTuningTarget(id?: string) {
  const tuning = useContext(PageCopyContext)?.tuning
  const ref = useCallback((node: HTMLElement | null) => {
    if (node && id && tuning?.hasTarget(id)) return tuning.bind(id, node)
  }, [id, tuning])
  return id && tuning?.hasTarget(id) ? { ref, 'data-portfolio-tuning': id } : {}
}
