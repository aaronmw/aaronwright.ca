import type { ColorField, Field, GroupField, PairField } from '@aaronmw/dev-panel'
import { lightness } from '@/lib/accentColors'
import type { createCardStore } from './cardPreferences'
import type { MosaicProject } from '../mosaic/types'
import { paletteLabels, projectPalette, toneKeys, type PaletteDraft, type ProjectId } from './projectPalette'
import { propertyReset } from './propertyReset'
import { baseOnly, type BindPreview } from './responsivePreview'

export function projectPaletteFields(project: MosaicProject, cards: ReturnType<typeof createCardStore>, bind: BindPreview = baseOnly): GroupField {
  const id = project.id as ProjectId
  const prefix = `project-${id}-colours`
  const draft = () => cards.getSnapshot().projectThemes[id]
  let previous = draft()
  let colours = projectPalette(id, previous).colors
  function swatches() {
    const current = draft()
    if (current !== previous) {
      previous = current
      colours = projectPalette(id, current).colors
    }
    return colours
  }

  function save(update: PaletteDraft | null) {
    const current = cards.getSnapshot()
    const projectThemes = { ...current.projectThemes }
    if (update) projectThemes[id] = { ...projectThemes[id], ...update }
    else delete projectThemes[id]
    cards.change({ ...current, projectThemes })
  }

  function reset(key: keyof PaletteDraft, field: Field) {
    // Clearing a tone override restores the authored lightness for the current base.
    return propertyReset(field, () => draft()?.[key] === undefined, () => save({ [key]: undefined }))
  }

  const base = bind<ColorField>({
    kind: 'color', id: `${prefix}-base`, label: 'Base colour',
    get: () => swatches().base, set: base => save({ base }),
  }, ({ preferences: { projectThemes } }, base) => {
    projectThemes[id] = { ...projectThemes[id], base }
  })
  const fields: Field[] = [base, reset('base', base)]
  for (const key of toneKeys) {
    const label = key === 'fill' && project.media.some(media => media.comparison) ? 'Button and image tint' : paletteLabels[key]
    const colour = () => swatches()[key]
    const pair: PairField = {
      kind: 'pair', id: `${prefix}-${key}`, label,
      fields: [bind({
        kind: 'number', id: `${prefix}-${key}-lightness`,
        label: `${label} lightness`, shortLabel: label,
        min: 0, max: 100, step: 1, unit: '%',
        get: () => draft()?.[key] ?? Math.round(lightness(colour())),
        set: value => save({ [key]: value }),
      }, ({ preferences: { projectThemes } }, value) => {
        projectThemes[id] = { ...projectThemes[id], [key]: value }
      }), {
        // The palette derives this swatch from the base colour and lightness.
        kind: 'color', id: `${prefix}-${key}-swatch`,
        label: `${label} colour`, shortLabel: label,
        get: colour, disabled: () => true, set: () => {},
      }],
    }
    fields.push(pair, reset(key, pair.fields[0]))
  }
  return {
    kind: 'group', id: prefix, label: 'Project colours', fields,
    actions: [{
      kind: 'action', id: `${prefix}-reset`, label: 'Reset project colours',
      disabled: () => !draft(), run: () => save(null),
    }],
  }
}
