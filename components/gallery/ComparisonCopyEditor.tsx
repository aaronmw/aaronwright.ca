'use client'

import { useState, type ReactNode } from 'react'
import { GalleryCopyExport } from './GalleryCopyExport'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import type { ComparisonState, MosaicProject } from '../mosaic/types'
import { serializeComparisonBlurbs } from '../mosaic/comparison'
import { AdjustmentButton } from '../mosaic/MosaicAdjustmentButton'
import {
  AdjustmentSelect,
  AdjustmentTextarea,
} from '../mosaic/MosaicAdjustmentField'
import { MosaicAdjustmentPanel } from '../mosaic/MosaicAdjustmentPanel'
import { useExperimentGallery } from '../mosaic/ExperimentGallery'
import styles from '../mosaic/MosaicAdjustmentToolbar.module.css'

type EditorProps = {
  project: MosaicProject
  change: (project: MosaicProject, field: ComparisonState, text: string) => void
  preview: (value: number, trigger: HTMLButtonElement) => void
  value?: number
}
const fields = [
  ['midpoint', 'Midpoint'],
  ['before', 'Mostly before'],
  ['after', 'Mostly after'],
] as const

export function ComparisonCopyEditor({
  project,
  change,
  preview,
  value,
}: EditorProps) {
  const copy = project.comparisonBlurbs!
  return (
    <div {...stopNavigationEventsPropagation()}>
      <div
        className={styles.row}
        role="group"
        aria-label="Preview comparison state"
      >
        {[
          [100, 'All Before'],
          [50, 'Midpoint'],
          [0, 'All After'],
        ].map(([position, label]) => (
          <AdjustmentButton
            key={position}
            aria-pressed={value === position}
            onClick={event => preview(Number(position), event.currentTarget)}
          >
            {label}
          </AdjustmentButton>
        ))}
      </div>
      {fields.map(([field, label]) => (
        <AdjustmentTextarea
          key={field}
          label={label}
          value={copy[field]}
          rows={5}
          onChange={event => {
            change(project, field, event.target.value)
          }}
        />
      ))}
      <GalleryCopyExport
        text={serializeComparisonBlurbs(project)}
        label="Copy comparison blurbs"
        exportLabel="Comparison blurbs"
      />
    </div>
  )
}

export function ShelfComparisonEditor({
  projects,
  change,
}: {
  projects: MosaicProject[]
  change: EditorProps['change']
}) {
  const comparisons = projects.filter(project => project.comparisonBlurbs)
  const [selected, setSelected] = useState(comparisons[0]?.id)
  const { open } = useExperimentGallery()
  const project =
    comparisons.find(item => item.id === selected) ?? comparisons[0]
  if (!project) return null
  return (
    <>
      <AdjustmentSelect
        label="Comparison copy"
        value={project.id}
        onChange={event => setSelected(event.target.value)}
      >
        {comparisons.map(item => (
          <option
            key={item.id}
            value={item.id}
          >
            {item.title}
          </option>
        ))}
      </AdjustmentSelect>
      <ComparisonCopyEditor
        key={project.id}
        project={project}
        change={change}
        preview={(value, trigger) => {
          // Authoring previews enter through the shared history owner. Ordinary
          // shelf openings always use midpoint; these explicit controls choose it.
          const keyboard = trigger.matches(':focus-visible')
          trigger.closest<HTMLElement>('[popover]')?.hidePopover()
          const card = document.querySelector<HTMLButtonElement>(
            `[data-mosaic-project="${CSS.escape(project.slug)}"]`,
          )
          if (keyboard) card?.focus({ preventScroll: true })
          open(project, null, card ?? trigger, value)
        }}
      />
    </>
  )
}

const entryRef = () => {}
export function ViewerDevPanel({ children }: { children: ReactNode }) {
  return (
    <div {...stopNavigationEventsPropagation()}>
      <MosaicAdjustmentPanel
        editing={false}
        projectEditor={false}
        entryRef={entryRef}
      >
        {children}
      </MosaicAdjustmentPanel>
    </div>
  )
}
