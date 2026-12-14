import type { createPortfolioDesign } from './designControls'
import { projectPaletteFields } from './projectPaletteFields'
import type { createPortfolioTuning } from './elementTuning'
import type { ChoiceField, Field, CustomField, GroupField, PanelReadiness } from '@aaronmw/dev-panel'
import { propertyReset } from './propertyReset'
import { defaultDividerAngle, defaultDividerHitboxWidth } from '../comparison/types'
import { slideTitleKey, type NoteChanges } from './noteDrafts'
import { projectSlideTitle } from '../mosaic/projectSlides'
import type { CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import type { MosaicProject } from '../mosaic/types'
import type { AnnotationEditorLocation } from '../mosaic/annotations'
import { cursorDemoFields, type MediaDraftStore } from './mediaDrafts'
import {
  defaultCardSettings,
  defaultPhaseTransitionSeconds,
  defaultOpeningRevealSeconds,
  type GallerySettings,
} from '../gallery/settings'
import {
  cardFields,
  changedCardSettings,
  defaultElasticSlideGap,
  phaseTransitionField,
  openingRevealField,
  dividerHitboxField,
  dividerAngleField,
  sectionPaddingField,
  sidebarBranchFields,
  type CardPreferences,
  type NumericCardField,
  type createCardStore,
} from './cardPreferences'

export type ProjectEditor = 'annotations' | 'annotation' | 'card-video'
export type PanelProps = {
  design?: ReturnType<typeof createPortfolioDesign>
  readiness?: PanelReadiness
  changes: ReturnType<typeof settingsChanges>
  tuning?: ReturnType<typeof createPortfolioTuning>
  cards: ReturnType<typeof createCardStore>
  viewer?: boolean
}

export function settingsChanges(
  preferences: CardPreferences,
  text: NoteChanges,
) {
  const cards = changedCardSettings(preferences)
  const sidebarBranches = Object.fromEntries(sidebarBranchFields
    .filter(field => preferences.sidebarBranches[field.id] !== field.default)
    .map(field => [field.id, preferences.sidebarBranches[field.id]]))
  const viewer = {
    ...(preferences.elasticSlideGap !== defaultElasticSlideGap && { elasticSlideGap: preferences.elasticSlideGap }),
    ...(Object.keys(sidebarBranches).length && { sidebarBranches }),
    ...(preferences.openingRevealSeconds !== defaultOpeningRevealSeconds && {
      openingRevealSeconds: preferences.openingRevealSeconds,
    }),
    ...(preferences.phaseTransitionSeconds !== defaultPhaseTransitionSeconds && {
      phaseTransitionSeconds: preferences.phaseTransitionSeconds,
    }),
    ...(preferences.dividerAngle !== defaultDividerAngle && { dividerAngle: preferences.dividerAngle }),
    ...(preferences.dividerHitboxWidth !== defaultDividerHitboxWidth && {
      dividerHitboxWidth: preferences.dividerHitboxWidth,
    }),
  }
  return {
    ...(preferences.sectionPadding !== sectionPaddingField.default && { sectionPadding: preferences.sectionPadding }),
    ...(Object.keys(preferences.projectThemes).length && { projectThemes: preferences.projectThemes }),
    ...(Object.keys(cards).length && { cards }),
    ...(Object.keys(viewer).length && { viewer }),
    ...text,
  }
}

export type MountProjectEditor = (
  projectId: string, editor: ProjectEditor, node: HTMLElement, signal: AbortSignal, location?: AnnotationEditorLocation,
) => void

export function projectPanelFields(
  project: MosaicProject,
  media: MediaDraftStore,
  cards: PanelProps['cards'],
  mountEditor: MountProjectEditor,
  getCopy?: () => CopyDrafts,
): Field[] {
  const id = `project-${project.id}`
  function editor(key: ProjectEditor, label: string): GroupField {
    const controls: CustomField = {
      kind: 'custom', id: `${id}-${key}-controls`, label: `${label} controls`,
      mount: (node, signal) => mountEditor(project.id, key, node, signal),
    }
    return { kind: 'group', id: `${id}-${key}`, label, fields: [controls] }
  }
  const fields: Field[] = [
    projectPaletteFields(project, cards),
    {
      kind: 'choice', id: `${id}-overlay-icons`, label: 'Media overlay icons',
      choices: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }],
      get: () => media.overlayIconTone(project.id),
      set: tone => {
        if (tone === 'light' || tone === 'dark') media.changeOverlayIconTone(project.id, tone)
      },
    },
  ]
  if (project.media.length) fields.push(editor('annotations', 'Annotations'))
  if (project.media.length > 1) fields.push({
    kind: 'sortable-list', id: `${id}-slide-order`, label: 'Slide order', draft: false,
    get() {
      const copy = getCopy?.()
      return media.orderedMedia(project).map(slide => ({
        id: slide.id,
        title: projectSlideTitle(slide, undefined, copy?.[slideTitleKey(project.id, slide.id)]),
      }))
    },
    save: ids => media.changeSlideOrder(project.id, ids),
  })
  if (project.media.some(slide => slide.video)) fields.push({
    ...editor('card-video', 'Card video'),
    disabled: () => !media.orderedMedia(project)[0]?.video,
  })
  for (const slide of project.media) {
    const defaults = slide.comparison?.after.hover?.cursor
    if (!defaults) continue
    const current = () => media.cursorDemo(project.id, slide.id) ?? defaults
    const groupId = `${id}-${slide.id}-cursor`
    fields.push({
      kind: 'group', id: groupId, label: 'Cursor demo',
      fields: cursorDemoFields.flatMap(({ key, ...options }): Field[] => {
        const field = {
          kind: 'number' as const, id: `${groupId}-${key}`, ...options,
          get: () => current()[key],
          set: (value: number) => media.changeCursorDemo(project.id, slide.id, { ...current(), [key]: value }),
        }
        return [field, propertyReset(field, () => field.get() === defaults[key], () => field.set(defaults[key]))]
      }),
    })
  }
  return fields
}

export function devPanelFields({ cards, design }: Pick<PanelProps, 'cards' | 'design'>): Field[] {
  const padding = {
    ...sectionPaddingField, kind: 'number' as const,
    get: () => cards.getSnapshot().sectionPadding,
    set: (value: number) => cards.change({ ...cards.getSnapshot(), sectionPadding: value }),
  }
  const sections: GroupField = {
    kind: 'group', id: 'page-sections', label: 'Page sections',
    fields: [padding, propertyReset(padding,
      () => padding.get() === sectionPaddingField.default,
      () => padding.set(sectionPaddingField.default),
    )],
  }
  const viewer: GroupField = {
    kind: 'group', id: 'viewer', label: 'Viewer',
    fields: [
      ...[phaseTransitionField, dividerHitboxField, dividerAngleField, openingRevealField].map((field): Field => ({
        ...field, kind: 'number',
        get: () => cards.getSnapshot()[field.id],
        set: value => cards.change({ ...cards.getSnapshot(), [field.id]: value }),
      })),
      {
        kind: 'toggle', id: 'elasticSlideGap', label: 'Align slide info to bottom',
        get: () => cards.getSnapshot().elasticSlideGap,
        set: value => cards.change({ ...cards.getSnapshot(), elasticSlideGap: value }),
      },
    ],
  }
  const branches: GroupField = {
    kind: 'group', id: 'sidebar-branches', label: 'Sidebar branches',
    fields: sidebarBranchFields.map(({ id, label, min, max, step, unit }) => ({
      kind: 'number', id: `sidebar-branch-${id}`, label, min, max, step, unit,
      get: () => cards.getSnapshot().sidebarBranches[id],
      set: value => {
        const current = cards.getSnapshot()
        cards.change({ ...current, sidebarBranches: { ...current.sidebarBranches, [id]: value } })
      },
    })),
  }
  function setCardSetting<K extends keyof GallerySettings>(
    key: K,
    value: GallerySettings[K],
  ) {
    const current = cards.getSnapshot()
    cards.change({
      ...current,
      settings: { ...current.settings, [key]: value },
    })
  }
  function cardProperty(key: keyof GallerySettings, field: Field): Field[] {
    const value = defaultCardSettings[key]
    return [field, propertyReset(field,
      () => cards.getSnapshot().settings[key] === value,
      () => setCardSetting(key, value),
    )]
  }
  function numberField({ key, ...field }: NumericCardField): Field[] {
    return cardProperty(key, {
      ...field,
      kind: 'number',
      id: key,
      get: () => cards.getSnapshot().settings[key],
      set: value => setCardSetting(key, value),
    })
  }
  const media: ChoiceField = {
    kind: 'choice', id: 'media', label: 'Media',
    choices: [
      { value: 'stills', label: 'Stills' },
      { value: 'segments', label: 'Segments' },
    ],
    get: () => cards.getSnapshot().mode,
    set: mode => cards.change({ ...cards.getSnapshot(), mode: mode === 'segments' ? mode : 'stills' }),
  }
  const defaultMode = cards.getServerSnapshot().mode
  const designSection: GroupField[] = design
    ? [{ kind: 'group', id: 'design', label: 'Design', fields: [...design.fields] }]
    : []
  return [
    ...designSection,
    sections,
    {
      kind: 'group',
      id: 'cards',
      label: 'Cards',
      fields: [
        media, propertyReset(media, () => media.get() === defaultMode, () => media.set(defaultMode)),
        ...cardFields.flatMap((field): Field[] => {
          const { key, label } = field
          if (key === 'redesignHoverAnimation')
            return cardProperty(key, {
              kind: 'toggle',
              id: key,
              label,
              get: () => cards.getSnapshot().settings[key],
              set: value => setCardSetting(key, value),
              fields: field.fields.flatMap(numberField),
            })
          return numberField(field)
        }),
      ],
      actions: [
        {
          kind: 'action',
          id: 'reset-cards',
          label: 'Reset cards',
          run: () =>
            cards.change({
              ...cards.getSnapshot(),
              settings: defaultCardSettings,
            }),
        },
      ],
    },
    viewer, branches,
  ]
}
