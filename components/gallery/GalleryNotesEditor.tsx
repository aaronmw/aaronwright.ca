'use client'

import { useState } from 'react'
import type { MosaicProject } from '../mosaic/types'
import {
  galleryNotesPosition,
  type GalleryNotesPosition,
} from '../mosaic/notesPresentation'
import { AdjustmentSelect } from '../mosaic/MosaicAdjustmentField'
import {
  serializeNotesPositions,
  type GalleryNotesPositions,
} from './notesPositions'
import { GalleryCopyExport } from './GalleryCopyExport'

const corners = [
  { label: 'Top left', vertical: 'top', horizontal: 'left' },
  { label: 'Top right', vertical: 'top', horizontal: 'right' },
  { label: 'Bottom left', vertical: 'bottom', horizontal: 'left' },
  { label: 'Bottom right', vertical: 'bottom', horizontal: 'right' },
] as const

export function GalleryNotesEditor({
  projects,
  drafts,
  change,
}: {
  projects: MosaicProject[]
  drafts: GalleryNotesPositions
  change: (id: string, position: GalleryNotesPosition) => void
}) {
  const eligible = projects.filter(
    project =>
      !project.about &&
      (project.longSummary?.trim() ||
        Object.values(project.comparisonBlurbs ?? {}).some(text =>
          text.trim(),
        ) ||
        project.media.some(media => media.description?.trim())),
  )
  const [selected, setSelected] = useState(eligible[0]?.id)
  const project = eligible.find(item => item.id === selected) ?? eligible[0]
  if (!project) return null
  const position = galleryNotesPosition(project.blurbPosition)
  return (
    <>
      <AdjustmentSelect
        label="Notes project"
        value={project.id}
        onChange={event => setSelected(event.target.value)}
      >
        {eligible.map(item => (
          <option
            key={item.id}
            value={item.id}
          >
            {item.title}
          </option>
        ))}
      </AdjustmentSelect>
      <AdjustmentSelect
        label="Notes corner"
        value={`${position.vertical}-${position.horizontal}`}
        onChange={event => {
          const corner = corners.find(
            item =>
              `${item.vertical}-${item.horizontal}` === event.target.value,
          )!
          change(project.id, {
            vertical: corner.vertical,
            horizontal: corner.horizontal,
          })
        }}
      >
        {corners.map(corner => (
          <option
            key={corner.label}
            value={`${corner.vertical}-${corner.horizontal}`}
          >
            {corner.label}
          </option>
        ))}
      </AdjustmentSelect>
      <GalleryCopyExport
        label="Copy Notes positions"
        exportLabel="Notes positions"
        text={serializeNotesPositions(drafts)}
      />
    </>
  )
}
