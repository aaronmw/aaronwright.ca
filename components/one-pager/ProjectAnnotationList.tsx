import type { CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import { projectAnnotations, type AnnotationLocation } from '../mosaic/annotations'
import { phaseLabels, projectSlideTitle } from '../mosaic/projectSlides'
import type { MosaicProject } from '../mosaic/types'
import { annotationTarget } from './tuningTargets'
import { slideTitleKey } from './noteDrafts'

export function ProjectAnnotationList({ project, open, drafts }: {
  project: MosaicProject
  drafts?: CopyDrafts
  open: (project: MosaicProject, location: AnnotationLocation) => void
}) {
  const entries = projectAnnotations(project).map(({ media, note, location }) => {
    const { scope } = location
    const context = [projectSlideTitle(media, undefined, drafts?.[slideTitleKey(project.id, media.id)])]
    if (scope !== 'slide') context.push(phaseLabels[scope])
    if (note.time) context.push(`${note.time.start}–${note.time.end}s`)
    const label = `${note.title} · ${context.join(' · ')}`
    return (
      <div key={annotationTarget(project.id, media.id, scope, note.id)} className="dp-actions" role="listitem" data-dp-filter-label={label}>
        <button className="dp-button" type="button" onClick={() => open(project, location)}>{label}</button>
      </div>
    )
  })
  return entries.length
    ? <div className="dp-group-fields" role="list" aria-label="Project annotations">{entries}</div>
    : (
      <div className="dp-row">
        <span className="dp-readout" style={{ gridColumn: '1 / -1', textAlign: 'start' }}>No annotations yet.</span>
      </div>
    )
}
