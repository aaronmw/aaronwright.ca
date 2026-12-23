import type { ButtonMigration, TuningRole, TuningSubgroup, TuningTarget } from '@aaronmw/dev-panel/element-tuning'
import type { MosaicProject } from '../mosaic/types'
import {
  actionDefaults, actionFace, actionKey, authoredFace, contactFaces, finalProjectLabel,
  type ActionId,
} from '../portfolio/presentation/actionFaces'
import { buttonFaceControl } from './buttonFaceTuning'
import { detailReadingOrder, readingActionInstance } from './detailReadingOrder'
import { pageCopy, pageCopyKey, projectLinkKey, projectLinkTemplate } from './pageCopyFields'
import { copyStoragePrefix } from './noteDrafts'

type Role = Omit<TuningRole, 'subgroups'> & { subgroups: TuningSubgroup[] }

const common = [
  'mode-system', 'mode-light', 'mode-dark', 'choose-system', 'choose-light', 'choose-dark',
  'browse-projects', 'close-projects',
] as const

// The active project and its position change without remounting the Tune popup.
export function buttonContext(projects: MosaicProject[]) {
  const names = new Map(projects.map(project => [project.id, project.title.replaceAll('\u00ad', '')]))
  const finalId = projects.filter(project => project.media.length).at(-1)?.id
  return { names, finalId }
}

export function buttonCatalog(projects: MosaicProject[], context: ReturnType<typeof buttonContext>) {
  const roles = new Map<string, Role>()
  const targets: TuningTarget[] = []
  const buttonMigrations: ButtonMigration[] = []
  function migrate(scope: ButtonMigration['scope'], id: string, from: string, copyDefault: string) {
    buttonMigrations.push({ scope, id, faceId: from, copyKey: copyStoragePrefix + from, copyDefault })
  }
  function role(id: string, label: string, control: ReturnType<typeof buttonFaceControl>): Role {
    const entry: Role = { id, label, controls: [control], subgroups: [] }
    roles.set(id, entry)
    return entry
  }
  function actionRole(action: ActionId) {
    const forward = action === 'next-project' || action === 'next-detail'
    const base = forward ? 'next' : action === 'previous-detail' ? 'previous' : action
    const id = base === 'next' || base === 'previous' ? `slides.${base}` : `buttons.${base}`
    const [text] = actionDefaults[base]
    return roles.get(id) ?? role(id, `All ${text} buttons`, buttonFaceControl(actionFace(base), text))
  }
  function register(action: ActionId, project?: MosaicProject) {
    const group = actionRole(action)
    const id = actionKey(action, project?.id)
    const [text] = actionDefaults[action]
    const label = `${project?.title ?? 'Homepage'} · ${text}`
    if (action === 'next-project' && project) {
      const subgroup = 'slides.next.projects'
      if (!group.subgroups.some(item => item.id === subgroup)) group.subgroups.push({
        id: subgroup, label: 'All Next Project buttons',
        buttonDefaults: { labelPattern: text, face: actionFace(action) },
      })
      targets.push({
        id, label, role: group.id, subgroup,
        localLabel: () => context.finalId === project.id ? finalProjectLabel : undefined,
      })
      // The retired wrap button's appearance belongs to the project. Only
      // its wording belongs to the final position.
      const old = `${project.id}/actions/first-project`
      const final = context.finalId === project.id
      const ordinary: ButtonMigration = { scope: 'target', id, faceId: id, copyKey: copyStoragePrefix + id, copyDefault: text }
      const wrap: ButtonMigration = { scope: 'target', id, faceId: old }
      buttonMigrations.push(...(final ? [wrap, ordinary] : [ordinary, wrap]))
      const wording: ButtonMigration = {
        scope: 'target', id: finalProjectLabel.id, copyKey: copyStoragePrefix + old, copyDefault: finalProjectLabel.default,
      }
      if (final) buttonMigrations.unshift(wording)
      else buttonMigrations.push(wording)
      return
    }
    targets.push({ id, label, role: group.id })
    if (action !== 'close') migrate('target', id, id, text)
  }

  for (const field of Object.keys(contactFaces) as (keyof typeof contactFaces)[]) {
    const id = pageCopyKey(field)
    const label = pageCopy[field]
    targets.push({ id, label, role: 'contact-labels', controls: [buttonFaceControl(contactFaces[field], label)] })
    migrate('target', id, id, label)
  }
  for (const action of common) register(action)
  for (const project of projects) {
    const name = () => context.names.get(project.id) ?? project.title
    if (project.url) {
      const id = projectLinkKey(project.id)
      const visit = roles.get('visit') ?? role('visit', 'All Visit buttons',
        buttonFaceControl(authoredFace(true, undefined, 'external'), projectLinkTemplate))
      targets.push({
        id, role: visit.id,
        get label() { return `Visit ${name()}` },
        labelValues: { get project() { return name() } },
      })
      migrate('target', id, id, projectLinkTemplate)
    }
    for (const action of [...common, 'close-details', 'close', 'next-project'] as const)
      register(action, project)

    // Filmstrip arrows used to share one face across every viewer. The other
    // media controls used to share one per project. Retain each original scope.
    const instances = (action: ActionId, items: { id: string; title: string }[]) => {
      if (!items.length) return
      const group = actionRole(action)
      const [text] = actionDefaults[action]
      const arrow = action === 'next' || action === 'previous'
      const detail = action === 'next-detail' || action === 'previous-detail'
      const previous = actionKey(action, arrow ? 'viewer' : project.id)
      const subgroup = arrow ? `${group.id}.filmstrip` : previous
      if (!group.subgroups.some(item => item.id === subgroup)) {
        group.subgroups.push({
          id: subgroup,
          label: arrow ? `All ${text} arrows` : `${project.title} · All ${text} buttons`,
          ...(detail && { buttonDefaults: { labelPattern: text, face: actionFace(action) } }),
        })
        migrate('subgroup', subgroup, previous, text)
      }
      for (const item of items) targets.push({
        id: actionKey(action, project.id, item.id),
        label: `${project.title} · ${item.title} · ${text}`,
        role: group.id,
        subgroup,
      })
    }
    const slides = project.media.map(media => ({ id: media.id, title: media.title || media.alt, media }))
    if (slides.length > 1) {
      instances('next', slides)
      instances('previous', slides)
    }
    const video = slides.filter(item => item.media.video)
    for (const action of ['play', 'pause', 'replay'] as const) instances(action, video)
    instances('close-image', slides.filter(item => !item.media.video))
    instances('retry', slides.filter(item => item.media.comparison))
    const stops = detailReadingOrder(project.media)
    if (stops.length > 1) {
      // Keep currently unavailable directions registered through reordering.
      const notes = stops.map(stop => {
        const slide = slides[stop.slideIndex]
        const phase = stop.scope === 'slide' ? '' : slide.media.phaseTitles?.[stop.scope] ?? stop.scope
        return {
          id: readingActionInstance(project.media, stop),
          title: [slide.title, phase, stop.note?.title].filter(Boolean).join(' · '),
        }
      })
      instances('next-detail', notes)
      instances('previous-detail', notes)
    }
  }
  if (projects.length) migrate('role', actionRole('close').id, 'viewer/actions/close', actionDefaults.close[0])
  return { roles: Array.from(roles.values()), targets, buttonMigrations }
}
