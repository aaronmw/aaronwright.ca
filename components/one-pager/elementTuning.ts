import { actionTargets, authoredFace, drawerFace, legacyFreshBooksArrows } from '../portfolio/presentation/actionFaces'
import type { MediaDraftStore } from './mediaDrafts'
import type { CopySource } from '@aaronmw/dev-panel/element-tuning'
import { buttonFaceControl } from './buttonFaceTuning'
import type { Field, PanelReadiness } from '@aaronmw/dev-panel'
import type { MountProjectEditor } from './devPanelFields'
import { createElementTuning, createTextFormattingControls, type TuningTarget } from '@aaronmw/dev-panel/element-tuning'
import { heroPortraitMask } from '@/lib/aboutPortrait'
import styles from './OnePager.module.css'
import { headerEntranceTiming, heroTextFadeTiming } from './stickyIdentity'
import type { MosaicProject } from '../mosaic/types'
import { annotationTarget, biographySectionTarget, heroTarget, introHeadlineTarget, projectHeadingTarget, projectSectionTarget, projectSlidesTarget, projectsHeadingTarget } from './tuningTargets'
import { projectAnnotations, type AnnotationEditorLocation, type AnnotationLocation } from '../mosaic/annotations'
import { comparisonSides } from '../mosaic/comparison'
import { projectSlideTitle } from '../mosaic/projectSlides'
import { biographyDraftKey, captionKey, noteKey, slideTitleKey } from './noteDrafts'
import { pageCopy, pageCopyKey, projectLinkKey } from './pageCopyFields'
import { onePagerGroups } from './projects'
import './copyFormatting.css'

const projectSize = 'var(--one-pager-project-heading-size)'
const sectionSize = 'var(--one-pager-section-heading-size)'
const displaySize = 'var(--one-pager-display-heading-size)'
const sidebarSectionCopy = 'sidebar-section-copy'

function sectionHeight(defaultHeight: number) {
  return {
    kind: 'length' as const,
    id: 'height',
    label: 'Minimum height',
    property: 'min-height',
    default: defaultHeight,
    unit: 'vh',
    min: 0,
    max: 100,
    step: 1,
    heightHandle: true,
  }
}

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
type ProjectFields = (project: MosaicProject) => Field[]

export function portfolioTuningOptions(
  projects: MosaicProject[],
  annotations = annotationTuningTargets(projects),
  projectFields?: ProjectFields,
  labelSource?: LabelSource,
  mountEditor?: MountProjectEditor,
) {
  // Read slide labels when Tune needs them. Rebuilding the catalog on each
  // keystroke would dismiss the popup that owns the title editor.
  const target = (id: string, label: string | (() => string), role: string, subgroup?: string): TuningTarget =>
    ({ id, get label() { return typeof label === 'string' ? label : label() }, role, subgroup })
  const button = (
    id: string,
    label: string | (() => string),
    face: ReturnType<typeof authoredFace>,
    role = 'action-labels',
    source = labelSource?.(id),
  ): TuningTarget =>
    Object.assign(target(id, label, role), { controls: [buttonFaceControl(face, source)] })
  const drawer = (id: string, label: () => string, editor?: ReturnType<typeof annotationEditor>, source?: CopySource) =>
    Object.assign(button(id, label, drawerFace(), 'drawer-headings', source), editor)
  function annotationEditor(projectId: string, location: AnnotationEditorLocation) {
    if (!mountEditor) return {}
    const id = annotationTarget(projectId, location.mediaId, location.scope, location.noteId ?? '')
    const label = location.noteId ? 'Edit annotation' : 'Add annotation'
    const popupFields: Field[] = [{
      kind: 'group', id: `${id}/editor-group`, label,
      fields: [{
        kind: 'custom', id: `${id}/editor`, label,
        mount: (node, signal) => mountEditor(projectId, 'annotation', node, signal, location),
      }],
    }]
    return { popupFields }
  }
  return {
    storagePrefix: 'portfolio.one-pager.element-tuning.v1/',
    roles: [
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
      { id: 'action-labels', label: 'All action labels', controls: formatting('left', 'nowrap') },
      { id: 'badges', label: 'All badge labels', controls: formatting() },
    ],
    targets: [
      {
        id: heroTarget,
        label: 'Hero',
        controls: [{
          ...sectionHeight(25),
          id: 'min-height',
          label: 'Minimum height',
          property: '--hero-min-height',
          heightHandle: false,
        }, {
          ...sectionHeight(50),
          id: 'max-height',
          label: 'Maximum height',
          property: '--hero-max-height',
        }, {
          kind: 'length',
          id: 'hero-text-fade-duration',
          label: 'Hero text fade duration',
          property: heroTextFadeTiming.property,
          default: heroTextFadeTiming.seconds,
          unit: 's',
          min: 0,
          max: 5,
          step: 0.1,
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
        id: introHeadlineTarget,
        label: 'Intro headline',
        role: 'section-headings',
        controls: [headingSize(sectionSize), sectionHeight(25)],
      },
      {
        id: biographySectionTarget,
        label: 'Biography section',
        controls: [sectionHeight(60)],
      },
      {
        id: projectsHeadingTarget,
        label: 'Recent Projects',
        role: 'section-headings',
        controls: [headingSize(sectionSize)],
      },
      target(pageCopyKey('name'), 'Name', 'identity'),
      target(pageCopyKey('role'), 'Professional title', 'identity'),
      target(pageCopyKey('viewed'), 'Viewed badge', 'badges'),
      target(biographyDraftKey, 'Biography', 'body-copy'),
      ...(['linkedIn', 'figma', 'email'] as const).map(field =>
        button(pageCopyKey(field), pageCopy[field], authoredFace(true, field === 'linkedIn' ? 'linkedin' : field))),
      ...actionTargets(projects).map(({ id, label, face }) => button(id, label, face)),
      ...onePagerGroups.map(group => target(captionKey(group.id, 'category'), group.title, 'categories')),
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
          ...(project.url ? [button(projectLinkKey(project.id), `${project.title} link`, authoredFace(true, undefined, 'external'))] : []),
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
  projectFields?: ProjectFields,
  labelSource?: LabelSource,
  mountEditor?: MountProjectEditor,
) {
  const options = portfolioTuningOptions(projects, annotations, projectFields, labelSource, mountEditor)
  const ids = new Set(options.targets.map(target => target.id))
  if (typeof window !== 'undefined') {
    for (const { previousId, sharedId } of legacyFreshBooksArrows) {
      if (!ids.has(sharedId)) continue
      // Preserve FreshBooks' target overrides when the viewer arrows first
      // become shared. Moving each record also lets a later reset stay reset.
      for (const control of ['button-face', 'text-align', 'text-wrap-style']) {
        const key = (target: string) => options.storagePrefix + JSON.stringify(['target', target, 'base', control])
        try {
          const storage = window.localStorage
          const oldKey = key(previousId)
          const previous = storage.getItem(oldKey)
          if (previous === null) continue
          const sharedKey = key(sharedId)
          if (storage.getItem(sharedKey) === null) storage.setItem(sharedKey, previous)
          storage.removeItem(oldKey)
        } catch { /* Unavailable storage can retry when the catalog is reopened. */ }
      }
    }
  }
  return { ...createElementTuning({ ...options, readiness }), hasTarget: (id: string) => ids.has(id) }
}
