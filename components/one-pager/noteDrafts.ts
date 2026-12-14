import type { CopySource } from '@aaronmw/dev-panel/element-tuning'
import { actionTargets, legacyFreshBooksArrows } from '../portfolio/presentation/actionFaces'
import type { PanelReadiness } from '@aaronmw/dev-panel'
import { createCopyDraftStore, type CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import { comparisonSides } from '../mosaic/comparison'
import { readComparisonDrafts } from '../gallery/comparisonDrafts'
import { projectSlideNotes, slideTitleSource } from '../mosaic/projectSlides'
import type { ComparisonState, MosaicProject } from '../mosaic/types'

import { introHeadline, joinIntroLines } from './introCopy'
import { biographySource } from '@/lib/mosaicAboutCopy'
import { metadataText } from '@/lib/siteMetadata'
import { pageCopy, pageCopyKey, projectLinkKey, projectLinkTemplate, type PageCopyField } from './pageCopyFields'
import { onePagerGroups } from './projects'

const prefix = 'portfolio.one-pager.notes-text.v1/'
const legacyKey = 'portfolio.one-pager.comparison-blurbs.v1'
export const introDraftKey = 'intro/markdown'
export const biographyDraftKey = 'intro/biography'
const pageFields = Object.keys(pageCopy) as PageCopyField[]
type NoteField = 'markdown' | ComparisonState
type SlidePatch = Partial<Record<NoteField, string>> & {
  title?: string
  phaseTitles?: Partial<Record<ComparisonState, string>>
}
type ProjectPatch = {
  title?: string
  summary?: string
  linkLabel?: string
  slides?: Record<string, SlidePatch>
}
export type NoteChanges = {
  actions?: Record<string, string>
  intro?: { headline?: string; biography?: string }
  page?: Partial<typeof pageCopy>
  groups?: Record<string, { title: string }>
  projects?: Record<string, ProjectPatch>
}

export function captionKey(ownerId: string, field: 'title' | 'summary' | 'category') {
  return `${ownerId}/${field}`
}

export function noteKey(projectId: string, slideId: string, field: NoteField) {
  return [projectId, slideId, field].join('/')
}

export function slideTitleKey(projectId: string, slideId: string, phase?: ComparisonState) {
  return [projectId, slideId, 'title', phase].filter(Boolean).join('/')
}

function storedText(raw: string | null) {
  if (raw === null) return undefined
  try {
    const value: unknown = JSON.parse(raw)
    return typeof value === 'string' ? value : undefined
  } catch {
    return undefined
  }
}

export function createNoteDraftStore(
  projects: MosaicProject[],
  descriptions: Record<string, string>,
  readiness?: PanelReadiness,
) {
  const notes = projects.flatMap(project =>
    project.media.flatMap(media => {
      const fields: readonly NoteField[] = media.comparison
        ? comparisonSides
        : ['markdown']
      return fields.map(field => {
        const published = projectSlideNotes(
          project,
          media,
          field === 'markdown' ? 'midpoint' : field,
        )
        const image =
          field === 'markdown' && media.description
            ? media.src
            : field === 'before' || field === 'after'
              ? media.comparison?.[field].src
              : undefined
        const source = (image && descriptions[image]) ?? published
        return {
          projectId: project.id,
          slideId: media.id,
          legacyComparison: Boolean(media.comparison && !media.comparisonBlurbs),
          field,
          key: noteKey(project.id, media.id, field),
          source,
          published,
        }
      })
    }),
  )
  const titles = projects.flatMap(project =>
    project.media.flatMap(media => {
      const phases = media.comparison ? [undefined, ...comparisonSides] : [undefined]
      return phases.map(phase => ({
        key: slideTitleKey(project.id, media.id, phase),
        projectId: project.id,
        slideId: media.id,
        phase,
        source: slideTitleSource(media, phase),
      }))
    }),
  )
  const byKey = new Map(notes.map(note => [note.key, note]))
  const sources = new Map(notes.map(note => [note.key, note.source]))
  for (const title of titles) sources.set(title.key, title.source)
  for (const project of projects) {
    if (project.url) sources.set(projectLinkKey(project.id), projectLinkTemplate)
    sources.set(captionKey(project.id, 'title'), project.title)
    sources.set(captionKey(project.id, 'summary'), project.summary)
  }
  for (const group of onePagerGroups)
    sources.set(captionKey(group.id, 'category'), group.title)
  sources.set(introDraftKey, introHeadline)
  sources.set(biographyDraftKey, biographySource)
  for (const field of pageFields) sources.set(pageCopyKey(field), pageCopy[field])
  const actions = actionTargets(projects)
  for (const { id, source } of actions) sources.set(id, source)
  const oldHeadlineKey = prefix + 'intro/headline'
  const oldPurposeKey = prefix + 'intro/purpose'
  const drafts = createCopyDraftStore({
    readiness,
    sources,
    storagePrefix: prefix,
    legacyStorageKeys: [legacyKey, oldHeadlineKey, oldPurposeKey],
    readLegacy() {
      const values: Record<string, string> = {}
      for (const { previousId, sharedId } of legacyFreshBooksArrows) {
        const label = storedText(localStorage.getItem(prefix + previousId))
        if (label !== undefined) values[sharedId] = label
      }
      const comparisons = readComparisonDrafts(localStorage.getItem(legacyKey))
      for (const note of notes) {
        if (!note.legacyComparison || note.field === 'markdown') continue
        const old = comparisons[note.projectId]?.[note.field]
        if (old !== undefined && old !== note.published) values[note.key] = old
      }
      const headline = storedText(localStorage.getItem(oldHeadlineKey))
      const purpose = storedText(localStorage.getItem(oldPurposeKey))
      if (headline !== undefined || purpose !== undefined)
        values[introDraftKey] = joinIntroLines(headline, purpose)
      return values
    },
  })
  return {
    ...drafts,
    projectGroups(drafts: CopyDrafts) {
      return onePagerGroups.map(group => {
        const title = drafts[captionKey(group.id, 'category')]
        return title === undefined ? group : { ...group, title: metadataText(title) || group.title }
      })
    },
    labelSource(id: string): CopySource | undefined {
      const authored = sources.get(id)
      if (authored === undefined) return
      return {
        getSource: () => drafts.getSnapshot()[id] ?? authored,
        change: value => drafts.change(id, value),
        subscribe: drafts.subscribe,
      }
    },
    note(projectId: string, slideId: string, field: NoteField) {
      return byKey.get(noteKey(projectId, slideId, field))!
    },
    changes(drafts: CopyDrafts): NoteChanges {
      const changed: Record<string, ProjectPatch> = {}
      for (const { id } of projects) {
        const linkLabel = drafts[projectLinkKey(id)]
        if (linkLabel !== undefined) (changed[id] ??= {}).linkLabel = linkLabel
        for (const field of ['title', 'summary'] as const) {
          const value = drafts[captionKey(id, field)]
          if (value !== undefined) (changed[id] ??= {})[field] = value
        }
      }
      function slidePatch(projectId: string, slideId: string): SlidePatch {
        const project = (changed[projectId] ??= {})
        const slides = (project.slides ??= {})
        return (slides[slideId] ??= {})
      }
      for (const { key, projectId, slideId, field } of notes) {
        if (drafts[key] !== undefined)
          slidePatch(projectId, slideId)[field] = drafts[key]
      }
      for (const { key, projectId, slideId, phase } of titles) {
        const title = drafts[key]
        if (title === undefined) continue
        const slide = slidePatch(projectId, slideId)
        if (phase) (slide.phaseTitles ??= {})[phase] = title
        else slide.title = title
      }
      const labels = Object.fromEntries(actions.filter(({ id }) => drafts[id] !== undefined).map(({ id }) => [id, drafts[id]]))
      const headline = drafts[introDraftKey]
      const biography = drafts[biographyDraftKey]
      const page: Partial<typeof pageCopy> = {}
      for (const field of pageFields) {
        const value = drafts[pageCopyKey(field)]
        if (value !== undefined) page[field] = value
      }
      const groups: Record<string, { title: string }> = {}
      for (const { id } of onePagerGroups) {
        const title = drafts[captionKey(id, 'category')]
        if (title !== undefined) groups[id] = { title }
      }
      return {
        ...(Object.keys(labels).length && { actions: labels }),
        ...((headline !== undefined || biography !== undefined) && {
          intro: {
            ...(headline !== undefined && { headline }),
            ...(biography !== undefined && { biography }),
          },
        }),
        ...(Object.keys(page).length && { page }),
        ...(Object.keys(groups).length && { groups }),
        ...(Object.keys(changed).length && { projects: changed }),
      }
    },
    comparisonCopy(project: MosaicProject, drafts: CopyDrafts) {
      const slide = project.media.find(media => media.comparison && !media.comparisonBlurbs)
      if (!slide || !project.comparisonBlurbs) return project
      const copy = { ...project.comparisonBlurbs }
      for (const field of comparisonSides) {
        const note = byKey.get(noteKey(project.id, slide.id, field))!
        copy[field] = drafts[note.key] ?? note.source
      }
      return { ...project, comparisonBlurbs: copy }
    },
  }
}
