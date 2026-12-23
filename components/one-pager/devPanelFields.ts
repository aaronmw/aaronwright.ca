import { createResponsiveControls } from '@aaronmw/dev-panel'
import { createPortfolioDesign } from './designControls'
import { projectPaletteFields } from './projectPaletteFields'
import type { createPortfolioTuning } from './elementTuning'
import type { ChoiceField, Field, CustomField, CustomFieldContext, GroupField, PanelReadiness } from '@aaronmw/dev-panel'
import { propertyReset } from './propertyReset'
import { baseOnly, createPreviewLayer, portfolioBreakpoints, type BindPreview } from './responsivePreview'
import { defaultDividerAngle, defaultDividerHitboxWidth } from '../comparison/types'
import { slideTitleKey, type createNoteDraftStore, type NoteChanges } from './noteDrafts'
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
export type PreviewSlot = ReturnType<CustomFieldContext['createPreviewSlot']>
export type PanelProps = {
  controls?: ReturnType<typeof createPortfolioControls>
  readiness?: PanelReadiness
  changes: ReturnType<typeof settingsChanges>
  tuning?: ReturnType<typeof createPortfolioTuning>
  cards: ReturnType<typeof createCardStore>
  notes?: ReturnType<typeof createNoteDraftStore>
  viewer?: boolean
}

export function canCopyChanges({ controls, changes, tuning }: PanelProps) {
  return Boolean(
    Object.keys(changes).length ||
    Object.keys(tuning?.getChanges() ?? {}).length ||
    Object.keys(controls?.responsive.getChanges() ?? {}).length,
  )
}

export function settingsChanges(
  preferences: CardPreferences,
  text: NoteChanges,
) {
  const cards = changedCardSettings(preferences)
  const groups: NonNullable<NoteChanges['groups']> = { ...text.groups }
  for (const [id, projectOrder] of Object.entries(preferences.projectOrder)) {
    groups[id] = { ...groups[id], projectOrder }
  }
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
    ...(Object.keys(groups).length && { groups }),
  }
}

export type MountProjectEditor = (
  projectId: string, editor: ProjectEditor, node: HTMLElement, signal: AbortSignal,
  context: CustomFieldContext | undefined, location?: AnnotationEditorLocation,
) => void

export function projectPanelFields(
  project: MosaicProject,
  media: MediaDraftStore,
  cards: PanelProps['cards'],
  mountEditor: MountProjectEditor,
  getCopy?: () => CopyDrafts,
  bind: BindPreview = baseOnly,
): Field[] {
  const id = `project-${project.id}`
  function editor(key: ProjectEditor, label: string): GroupField {
    const controls: CustomField = {
      kind: 'custom', id: `${id}-${key}-controls`, label: `${label} controls`,
      mount: (node, signal, context) => mountEditor(project.id, key, node, signal, context),
    }
    return { kind: 'group', id: `${id}-${key}`, label, fields: [controls] }
  }
  const fields: Field[] = [
    projectPaletteFields(project, cards, bind),
    bind<ChoiceField>({
      kind: 'choice', id: `${id}-overlay-icons`, label: 'Media overlay icons',
      choices: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }],
      get: () => media.overlayIconTone(project.id),
      set: tone => {
        if (tone === 'light' || tone === 'dark') media.changeOverlayIconTone(project.id, tone)
      },
    }, ({ media }, tone) => {
      if (tone === 'light' || tone === 'dark') (media[project.id] ??= {}).overlayIconTone = tone
    }),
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
        const cursor = bind(field, ({ media, projects }, value) => {
          const base = projects.find(item => item.id === project.id)?.media
            .find(item => item.id === slide.id)?.comparison?.after.hover?.cursor
          if (!base) return
          const patchProject = media[project.id] ??= {}
          const slides = patchProject.slides ??= {}
          const patch = slides[slide.id] ??= {}
          patch.cursorDemo = { ...(patch.cursorDemo ?? base), [key]: value }
        })
        return [cursor, propertyReset(field, () => field.get() === defaults[key], () => field.set(defaults[key]))]
      }),
    })
  }
  return fields
}

function projectOrderFields(cards: PanelProps['cards'], notes: NonNullable<PanelProps['notes']>): GroupField {
  return {
    kind: 'group', id: 'project-order', label: 'Project order',
    fields: notes.projectGroups(notes.getSnapshot()).flatMap(group => {
      const order = () => cards.getSnapshot().projectOrder[group.id]
      const field: Field = {
        kind: 'sortable-list', id: `project-order-${group.id}`, draft: false,
        get label() { return notes.projectGroups(notes.getSnapshot()).find(item => item.id === group.id)!.title },
        get() {
          const copy = notes.getSnapshot()
          return (order() ?? group.projects).map(id => ({ id, title: notes.projectTitle(id, copy) }))
        },
        save(ids) {
          const remaining = new Set(group.projects)
          if (ids.length !== remaining.size || !ids.every(id => remaining.delete(id))) return
          const current = cards.getSnapshot()
          cards.change({ ...current, projectOrder: { ...current.projectOrder, [group.id]: [...ids] } })
        },
      }
      return [field, propertyReset(field, () => !order(), () => field.save(group.projects))]
    }),
  }
}

export function devPanelFields(
  { cards, design, notes }: Pick<PanelProps, 'cards' | 'notes'> & { design?: ReturnType<typeof createPortfolioDesign> },
  bind: BindPreview = baseOnly,
): Field[] {
  const padding = bind({
    ...sectionPaddingField, kind: 'number' as const,
    get: () => cards.getSnapshot().sectionPadding,
    set: (value: number) => cards.change({ ...cards.getSnapshot(), sectionPadding: value }),
  }, ({ preferences }, value) => { preferences.sectionPadding = value })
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
      ...[phaseTransitionField, dividerHitboxField, dividerAngleField, openingRevealField].map(field => {
        const input = {
          ...field, kind: 'number' as const,
          get: () => cards.getSnapshot()[field.id],
          set: (value: number) => cards.change({ ...cards.getSnapshot(), [field.id]: value }),
        }
        // Grab width controls pointer hit testing only.
        return field === dividerHitboxField ? input : bind(input, ({ preferences }, value) => {
          preferences[field.id] = value
        })
      }),
      bind({
        kind: 'toggle', id: 'elasticSlideGap', label: 'Align slide info to bottom',
        get: () => cards.getSnapshot().elasticSlideGap,
        set: value => cards.change({ ...cards.getSnapshot(), elasticSlideGap: value }),
      }, ({ preferences }, value) => { preferences.elasticSlideGap = value }),
    ],
  }
  const branches: GroupField = {
    kind: 'group', id: 'sidebar-branches', label: 'Sidebar branches',
    fields: sidebarBranchFields.map(({ id, label, min, max, step, unit }) => bind({
      kind: 'number', id: `sidebar-branch-${id}`, label, min, max, step, unit,
      get: () => cards.getSnapshot().sidebarBranches[id],
      set: value => {
        const current = cards.getSnapshot()
        cards.change({ ...current, sidebarBranches: { ...current.sidebarBranches, [id]: value } })
      },
    }, ({ preferences }, value) => { preferences.sidebarBranches[id] = value })),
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
    return cardProperty(key, bind({
      ...field,
      kind: 'number',
      id: key,
      get: () => cards.getSnapshot().settings[key],
      set: value => setCardSetting(key, value),
    }, ({ preferences }, value) => { preferences.settings[key] = value }))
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
    ...(notes ? [projectOrderFields(cards, notes)] : []),
    {
      kind: 'group',
      id: 'cards',
      label: 'Cards',
      fields: [
        media, propertyReset(media, () => media.get() === defaultMode, () => media.set(defaultMode)),
        ...cardFields.flatMap((field): Field[] => {
          const { key, label } = field
          if (key === 'redesignHoverAnimation')
            return cardProperty(key, bind({
              kind: 'toggle',
              id: key,
              label,
              get: () => cards.getSnapshot().settings[key],
              set: value => setCardSetting(key, value),
              fields: field.fields.flatMap(numberField),
            }, ({ preferences }, value) => { preferences.settings[key] = value }))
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

/** The full catalog outlives panel remounts, viewer switches and Tune popup rebuilds. */
export function createPortfolioControls(
  root: HTMLElement,
  projects: MosaicProject[],
  cards: PanelProps['cards'],
  notes: NonNullable<PanelProps['notes']>,
  media: MediaDraftStore,
  mountEditor: MountProjectEditor,
) {
  const responsive = createResponsiveControls({
    storagePrefix: 'portfolio.one-pager.responsive.v1/',
    breakpoints: portfolioBreakpoints,
  })
  const design = createPortfolioDesign(root, responsive)
  const preview = createPreviewLayer(responsive)
  const fields = devPanelFields({ cards, notes, design }, preview.bind)
  const popups = new Map(projects.map(project => [
    project.id, projectPanelFields(project, media, cards, mountEditor, notes.getSnapshot, preview.bind),
  ]))
  return {
    responsive,
    // The panel resets its attached Tune and responsive controllers directly.
    reset: { stores: [design, cards, media, notes] },
    fields,
    projectFields: (project: MosaicProject) => popups.get(project.id)!,
    snapshot: preview.snapshot,
    design,
    dispose() {
      design.dispose()
      responsive.dispose()
    },
  }
}
