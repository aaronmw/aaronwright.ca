import type { NumberField, ResponsiveControls, ResponsiveField, ToggleField } from '@aaronmw/dev-panel'
import type { MosaicProject } from '../mosaic/types'
import { sectionPaddingField, type CardPreferences } from './cardPreferences'
import { applyMediaChanges, type MediaChanges } from './publishedMedia'

const portrait = '(orientation: portrait)'

// These IDs also key saved drafts. Keep Portrait mobile last so it can
// override individual Portrait settings without changing the others.
export const portfolioBreakpoints = [
  { id: 'portrait', label: 'Portrait', media: portrait },
  { id: 'landscape', label: 'Landscape', media: '(orientation: landscape)' },
  { id: 'mobile-portrait', label: 'Portrait mobile', media: `(max-width: 42rem) and ${portrait}` },
] as const

type Preview = {
  preferences: CardPreferences
  media: NonNullable<MediaChanges['projects']>
  projects: readonly MosaicProject[]
}
type FieldValue<F> = F extends NumberField ? number : F extends ToggleField ? boolean : string
export type BindPreview = <F extends ResponsiveField>(
  field: F,
  apply: (preview: Preview, value: FieldValue<F>) => void,
) => F

export const baseOnly: BindPreview = field => field

// Only the package resolves media queries. Keep its effective values as
// transformations, never as snapshots of the base at the time of an edit.
export function createPreviewLayer(responsive: ResponsiveControls) {
  const active = new Map<string, (preview: Preview) => void>()
  const bind: BindPreview = (field, apply) => responsive.field(field, value => {
    if (value === undefined) active.delete(field.id)
    else active.set(field.id, preview => apply(preview, value))
  })
  function snapshot() {
    const edits = Array.from(active.values())
    // An explicit override can equal the base even when the mobile CSS default differs.
    const overridesPadding = active.has(sectionPaddingField.id)
    return (base: CardPreferences, projects: MosaicProject[]) => {
      if (!edits.length) return { preferences: base, projects, overridesPadding }
      const preferences = {
        ...base,
        settings: { ...base.settings },
        sidebarBranches: { ...base.sidebarBranches },
        projectThemes: { ...base.projectThemes },
      }
      const media: Preview['media'] = {}
      for (const apply of edits) apply({ preferences, media, projects })
      return {
        preferences,
        overridesPadding,
        projects: Object.keys(media).length ? applyMediaChanges(projects, { projects: media }) : projects,
      }
    }
  }
  return { bind, snapshot }
}
