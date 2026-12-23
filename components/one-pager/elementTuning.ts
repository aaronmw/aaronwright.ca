import { drawerFace } from '../portfolio/presentation/actionFaces'
import type { MediaDraftStore } from './mediaDrafts'
import type { CopySource, TuningRole } from '@aaronmw/dev-panel/element-tuning'
import { buttonCatalog, buttonContext } from './buttonCatalog'
import { buttonFaceControl } from './buttonFaceTuning'
import type { Field, PanelReadiness } from '@aaronmw/dev-panel'
import type { createPortfolioControls, MountProjectEditor } from './devPanelFields'
import { createElementTuning, createPanZoomControls, createTextFormattingControls, type TuningTarget } from '@aaronmw/dev-panel/element-tuning'
import { avatarCrop, heroPortraitMask } from '@/lib/aboutPortrait'
import { metadataText } from '@/lib/siteMetadata'
import { portfolioGeometry } from '@/lib/portfolioTokens'
import styles from './OnePager.module.css'
import { headerEntranceTiming } from './stickyIdentity'
import type { MosaicProject } from '../mosaic/types'
import { annotationTarget, avatarTarget, biographySectionTarget, heroTarget, introHeadlineTarget, projectHeadingTarget, projectSectionTarget, projectSlidesTarget, projectsHeadingTarget } from './tuningTargets'
import { projectAnnotations, type AnnotationEditorLocation, type AnnotationLocation } from '../mosaic/annotations'
import { comparisonSides } from '../mosaic/comparison'
import { projectSlideTitle } from '../mosaic/projectSlides'
import { biographyDraftKey, captionKey, copyStoragePrefix, noteKey, slideTitleKey } from './noteDrafts'
import { pageCopy, pageCopyKey } from './pageCopyFields'
import { onePagerGroups } from './projects'
import './copyFormatting.css'

const projectSize = 'var(--one-pager-project-heading-size)'
const sectionSize = 'var(--one-pager-section-heading-size)'
const displaySize = 'var(--one-pager-display-heading-size)'
const sidebarSectionCopy = 'sidebar-section-copy'

function headingSize(authored: string) {
  return {
    kind: 'style' as const,
    id: 'font-size',
    label: 'Font size',
    property: 'font-size',
    default: authored,
    choices: [
      { value: projectSize, label: 'Project title' },
      { value: sectionSize, label: 'Section heading' },
      { value: displaySize, label: 'Display heading' },
    ],
  }
}

function formatting(alignment: 'left' | 'center' = 'left', wrapping: 'auto' | 'balance' | 'pretty' | 'nowrap' = 'auto') {
  const [align, wrap] = createTextFormattingControls({ alignment: { default: alignment } })
  const lineWrapping = {
    ...wrap,
    default: wrapping,
    choices: [...wrap.choices, { value: 'nowrap', label: "Don't wrap" }],
  }
  return [align, lineWrapping].map(control => ({
    ...control,
    // A Markdown field can replace its paragraphs or become an editor while selected.
    // Let CSS reach the current blocks; leave authored inline styles and priorities intact.
    apply(element: HTMLElement, value: string | number | null) {
      const attr = `data-copy-${control.property}`
      if (value === null) element.removeAttribute(attr)
      else element.setAttribute(attr, String(value))
    },
  }))
}

type AnnotationTarget = { id: string; label: string; labelSource?: CopySource; projectId?: string; location?: AnnotationLocation }

export function annotationTuningTargets(projects: MosaicProject[], mediaStore?: MediaDraftStore, source?: LabelSource): AnnotationTarget[] {
  return projects.flatMap(project => projectAnnotations(project).map(({ media, note, location, index }) => ({
    id: annotationTarget(project.id, media.id, location.scope, note.id),
    projectId: project.id, location,
    labelSource: mediaStore && {
      getSource: () => mediaStore.getAnnotations(project.id, media.id, location.scope).find(item => item.id === note.id)?.title ?? '',
      change: (value: string) => mediaStore.changeAnnotationText(project.id, media.id, location.scope, note.id, 'title', value),
      subscribe: mediaStore.subscribe,
    },
    get label() {
      const title = source?.(slideTitleKey(project.id, media.id))?.getSource()
      return `${project.title} · ${projectSlideTitle(media, undefined, title)} · ${location.scope} annotation ${index + 1}`
    },
  })))
}

type LabelSource = (id: string) => CopySource | undefined
type TuningControls = Partial<Pick<ReturnType<typeof createPortfolioControls>, 'projectFields' | 'design' | 'responsive'>>

export function portfolioTuningOptions(
  projects: MosaicProject[],
  annotations = annotationTuningTargets(projects),
  { projectFields, design, responsive }: TuningControls = {},
  labelSource?: LabelSource,
  mountEditor?: MountProjectEditor,
  context = buttonContext(projects),
) {
  const buttons = buttonCatalog(projects, context)
  const sectionHeight = (defaultHeight: number) => ({
    kind: 'length' as const,
    responsive: !!responsive,
    id: 'height',
    label: 'Minimum height',
    property: 'min-height',
    default: defaultHeight,
    unit: 'vh',
    min: 0,
    max: 100,
    step: 1,
    heightHandle: true,
  })
  // Read slide labels when Tune needs them. Rebuilding the catalog on each
  // keystroke would dismiss the popup that owns the title editor.
  const target = (id: string, label: string | (() => string), role: string, subgroup?: string): TuningTarget =>
    ({ id, get label() { return typeof label === 'string' ? label : label() }, role, subgroup })
  // Disclosure headings edit actual slide/annotation content. Their copy
  // belongs to the underlying document, even in layouts without a drawer.
  const drawer = (id: string, label: () => string, editor?: ReturnType<typeof annotationEditor>, source = labelSource?.(id)) =>
    Object.assign(target(id, label, 'drawer-headings'), { controls: [buttonFaceControl(drawerFace(), source)] }, editor)
  function annotationEditor(projectId: string, location: AnnotationEditorLocation) {
    if (!mountEditor) return {}
    const id = annotationTarget(projectId, location.mediaId, location.scope, location.noteId ?? '')
    const label = location.noteId ? 'Edit annotation' : 'Add annotation'
    const popupFields: Field[] = [{
      kind: 'group', id: `${id}/editor-group`, label,
      fields: [{
        kind: 'custom', id: `${id}/editor`, label,
        mount: (node, signal, context) => mountEditor(projectId, 'annotation', node, signal, context, location),
      }],
    }]
    return { popupFields }
  }
  return {
    storagePrefix: 'portfolio.one-pager.element-tuning.v1/',
    responsive,
    buttonMigrations: buttons.buttonMigrations,
    roles: [
      ...buttons.roles.map(role => ({
        ...role,
        controls: [...role.controls, ...formatting('left', 'nowrap')],
      })),
      { id: 'project-headings', label: 'All project headings', controls: [headingSize(projectSize), ...formatting('left', 'balance')] },
      { id: 'section-headings', label: 'All section headings', controls: formatting('center', 'balance') },
      { id: 'identity', label: 'All identity text', controls: formatting('center', 'balance') },
      { id: 'categories', label: 'All project categories', controls: formatting('left', 'balance') },
      { id: 'summaries', label: 'All project descriptions', controls: formatting('left', 'balance') },
      {
        id: 'body-copy',
        label: 'All body copy',
        controls: formatting('left', 'pretty'),
        subgroups: [{ id: sidebarSectionCopy, label: 'All sidebar section copy', controlIds: ['text-align', 'text-wrap-style'] }],
      },
      { id: 'drawer-headings', label: 'All drawer headings', controls: formatting('left', 'nowrap') },
      { id: 'contact-labels', label: 'All contact labels', controls: formatting('left', 'nowrap') },
      { id: 'badges', label: 'All badge labels', controls: formatting() },
    ] satisfies TuningRole[],
    targets: [
      {
        id: heroTarget,
        label: 'Hero',
        controls: [{
          ...sectionHeight(portfolioGeometry.introMinHeightVh),
          id: 'min-height',
          property: '--hero-min-height',
          heightHandle: false,
        }, {
          ...sectionHeight(portfolioGeometry.heroMaxHeightVh),
          id: 'max-height',
          label: 'Maximum height',
          property: '--hero-max-height',
        }, {
          kind: 'length',
          id: 'header-entrance-duration',
          label: 'Header entrance duration',
          property: headerEntranceTiming.property,
          default: headerEntranceTiming.seconds,
          unit: 's',
          min: 0,
          max: 5,
          step: 0.1,
        }, {
          kind: 'class',
          id: 'alignment',
          label: 'Alignment',
          default: 'center',
          choices: [
            { value: 'center', label: 'Centred', className: styles.heroCenter },
            { value: 'left', label: 'Left aligned', className: styles.heroLeft },
          ],
        }, {
          kind: 'gradient',
          id: 'portrait-mask',
          label: 'Portrait mask',
          property: '--one-pager-portrait-mask',
          default: heroPortraitMask,
        }],
      },
      {
        id: avatarTarget,
        label: 'Avatar',
        popupFields: design?.avatarFields,
        controls: createPanZoomControls({
          zoom: { default: avatarCrop.zoom, max: 1000 },
          x: { default: avatarCrop.panX },
        }),
      },
      {
        id: introHeadlineTarget,
        label: 'Intro headline',
        role: 'section-headings',
        controls: [headingSize(displaySize), sectionHeight(portfolioGeometry.introMinHeightVh)],
      },
      {
        id: biographySectionTarget,
        label: 'Biography section',
        controls: [sectionHeight(60)],
      },
      {
        id: projectsHeadingTarget,
        label: pageCopy.projectsHeading,
        role: 'section-headings',
        controls: [headingSize(sectionSize)],
      },
      target(pageCopyKey('name'), 'Name', 'identity'),
      target(pageCopyKey('role'), 'Professional title', 'identity'),
      target(pageCopyKey('viewed'), 'Viewed badge', 'badges'),
      target(biographyDraftKey, 'Biography', 'body-copy'),
      ...buttons.targets,
      ...onePagerGroups.map(group => {
        const key = captionKey(group.id, 'category')
        const source = labelSource?.(key)
        return target(key, () => metadataText(source?.getSource() ?? '') || group.title, 'categories')
      }),
      ...projects.flatMap((project): TuningTarget[] => {
        const popupFields = projectFields?.(project)
        const slideOrder = popupFields?.find(field => field.kind === 'sortable-list')
        return [
          ...(popupFields ? [{
            id: projectSectionTarget(project.id), label: `${project.title} section`,
            popupFields,
          }] : []),
          { ...target(projectHeadingTarget(project.id), project.title, 'project-headings'), popupFields },
          ...(slideOrder ? [{
            id: projectSlidesTarget(project.id), label: `${project.title} slides`,
            popupFields: [slideOrder],
          }] : []),
          target(captionKey(project.id, 'summary'), `${project.title} description`, 'summaries'),
          ...project.media.flatMap(media => {
            const key = slideTitleKey(project.id, media.id)
            const source = labelSource?.(key)
            const slide = () => `${project.title} · ${projectSlideTitle(media, undefined, source?.getSource())}`
            const fields = media.comparison ? comparisonSides : ['markdown'] as const
            return [
              drawer(key, slide, media.comparison ? undefined : annotationEditor(project.id, { mediaId: media.id, scope: 'slide' }), source),
              ...fields.flatMap(field => {
                const name = field === 'markdown' ? slide : () => `${slide()} · ${field}`
                return [
                  ...(field === 'markdown' ? [] : [drawer(slideTitleKey(project.id, media.id, field), name,
                    annotationEditor(project.id, { mediaId: media.id, scope: field }))]),
                  target(noteKey(project.id, media.id, field), () => `${name()} notes`, 'body-copy', sidebarSectionCopy),
                ]
              }),
            ]
          }),
        ]
      }),
      ...annotations.flatMap(item => [
        drawer(`${item.id}/title`, () => `${item.label} title`,
          item.projectId && item.location ? annotationEditor(item.projectId, item.location) : undefined, item.labelSource),
        target(`${item.id}/markdown`, () => `${item.label} text`, 'body-copy', sidebarSectionCopy),
      ]),
    ],
  } satisfies Parameters<typeof createElementTuning>[0]
}

export function createPortfolioTuning(
  projects: MosaicProject[],
  annotations = annotationTuningTargets(projects),
  readiness?: PanelReadiness,
  controls?: TuningControls,
  labelSource?: LabelSource,
  mountEditor?: MountProjectEditor,
) {
  const context = buttonContext(projects)
  const options = portfolioTuningOptions(projects, annotations, controls, labelSource, mountEditor, context)
  const ids = new Set(options.targets.map(target => target.id))
  prepareButtonMigrations(options)
  const tuning = createElementTuning({ ...options, readiness })
  return {
    ...tuning,
    hasTarget: (id: string) => ids.has(id),
    updateProjects(current: MosaicProject[]) {
      const next = buttonContext(current)
      // Ordinary typing and design previews also update the projects array.
      // Only names and the wrapping position affect button resolution.
      if (context.finalId === next.finalId &&
        current.every(({ id }) => context.names.get(id) === next.names.get(id))) return
      Object.assign(context, next)
      tuning.refreshButtons()
    },
  }
}

/** Before scoped properties, the two filmstrip arrows and Close moved
 * from FreshBooks to one viewer-wide key. Preserve the intervening reset
 * markers too. The package then imports those keys at their original scope. */
function prepareButtonMigrations(options: ReturnType<typeof portfolioTuningOptions>) {
  if (typeof window === 'undefined') return
  try {
    const storage = window.localStorage
    if (!storage) return
    const move = (from: string, ...destinations: string[]) => {
      const previous = storage.getItem(from)
      if (previous === null) return
      for (const to of destinations) {
        if (storage.getItem(to) === null) storage.setItem(to, previous)
      }
      storage.removeItem(from)
    }
    const key = (scope: string, id: string, control: string) =>
      options.storagePrefix + JSON.stringify([scope, id, 'base', control])
    const formatting = ['text-align', 'text-wrap-style']
    for (const action of ['previous', 'next', 'close']) {
      const old = `freshbooks/actions/${action}`
      const shared = `viewer/actions/${action}`
      const migration = options.buttonMigrations.find(item => item.faceId === shared)
      if (!migration) continue
      const text = storage.getItem(copyStoragePrefix + old)
      if (text !== null) {
        try {
          const value: unknown = JSON.parse(text)
          if (typeof value === 'string') migration.copyValue = value
        } catch { /* Ignore just this malformed legacy label. */ }
      }
      for (const property of formatting)
        move(key('target', old, property), key('target', shared, property))
    }
    // The button migration handles face and label properties. Move existing
    // text formatting into the same groups, leaving newer edits untouched.
    const groups = options.roles.filter(role =>
      role.id === 'contact-labels' || role.controls.some(control => control.kind === 'button-face'))
    for (const property of formatting) {
      move(key('role', 'action-labels', property), ...groups.map(role => key('role', role.id, property)))
      for (const { faceId, id, scope } of options.buttonMigrations) {
        if (!faceId || (scope === 'target' && id === faceId)) continue
        move(key('target', faceId, property), key(scope, id, property))
      }
    }
    for (const migration of options.buttonMigrations) {
      const shared = migration.faceId
      if (!shared?.startsWith('viewer/actions/')) continue
      const old = shared.replace('viewer/', 'freshbooks/')
      if (storage.getItem(key('target', shared, 'button-face')) === null &&
        storage.getItem(key('target', old, 'button-face')) !== null)
        migration.faceId = old
    }
  } catch { /* Storage may be unavailable. Retry when the catalog is reopened. */ }
}
