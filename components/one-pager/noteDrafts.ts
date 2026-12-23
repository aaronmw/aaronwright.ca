import type { CopySource } from '@aaronmw/dev-panel/element-tuning'
import type { PanelReadiness } from '@aaronmw/dev-panel'
import { createCopyDraftStore, type CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import { comparisonSides } from '../mosaic/comparison'
import { readComparisonDrafts } from '../gallery/comparisonDrafts'
import { projectSlideNotes, slideTitleSource } from '../mosaic/projectSlides'
import type { ComparisonState, MosaicProject } from '../mosaic/types'

import { introHeadline, joinIntroLines } from './introCopy'
import mergedCopyDrafts from './mergedCopyDrafts.json'
import { biographySource } from '@/lib/mosaicAboutCopy'
import { metadataText } from '@/lib/siteMetadata'
import { pageCopy, pageCopyKey } from './pageCopyFields'
import { onePagerGroups, type OnePagerGroup, type ProjectOrder } from './projects'
import { removeSavedOverrides } from './propertyReset'

export const copyStoragePrefix = 'portfolio.one-pager.notes-text.v1/'
const legacyKey = 'portfolio.one-pager.comparison-blurbs.v1'
export const introDraftKey = 'intro/markdown'
export const biographyDraftKey = 'intro/biography'
const pageFields = ['name', 'role', 'projectsHeading', 'viewed'] as const
type NoteField = 'markdown' | ComparisonState
type SlidePatch = Partial<Record<NoteField, string>> & {
  title?: string
  phaseTitles?: Partial<Record<ComparisonState, string>>
}
type ProjectPatch = {
  title?: string
  summary?: string
  slides?: Record<string, SlidePatch>
}
export type NoteChanges = {
  intro?: { headline?: string; biography?: string }
  page?: Partial<Pick<typeof pageCopy, typeof pageFields[number]>>
  groups?: Record<string, { title?: string; projectOrder?: string[] }>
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
        const screenshotId = field === 'before' || field === 'after'
          ? media.comparison?.[field].id
          : media.id
        const source = (screenshotId && descriptions[screenshotId]) ?? published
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
  // Only Markdown previews use the glossary. Drawer titles and controls are plain text.
  const publishedMarkdown = new Map(notes.map(note => [note.key, note.published]))
  for (const project of projects) {
    publishedMarkdown.set(captionKey(project.id, 'title'), project.title)
    publishedMarkdown.set(captionKey(project.id, 'summary'), project.summary)
  }
  for (const group of onePagerGroups)
    publishedMarkdown.set(captionKey(group.id, 'category'), group.title)
  publishedMarkdown.set(introDraftKey, introHeadline)
  publishedMarkdown.set(biographyDraftKey, biographySource)

  const sources = new Map(publishedMarkdown)
  for (const note of notes) sources.set(note.key, note.source)
  for (const title of titles) sources.set(title.key, title.source)
  for (const field of pageFields) sources.set(pageCopyKey(field), pageCopy[field])
  const oldHeadlineKey = copyStoragePrefix + 'intro/headline'
  const oldPurposeKey = copyStoragePrefix + 'intro/purpose'
  const legacyStorageKeys = [
    legacyKey, oldHeadlineKey, oldPurposeKey,
  ]
  const drafts = createCopyDraftStore({
    readiness,
    sources,
    storagePrefix: copyStoragePrefix,
    legacyStorageKeys,
    readLegacy() {
      const values: Record<string, string> = {}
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
    publishedMarkdown,
    resetAll() {
      // Remove the old imports first so a reset cannot restore earlier copy.
      removeSavedOverrides(legacyStorageKeys)
      drafts.resetAll()
    },
    retireMergedDrafts() {
      // The proofread sources differ from the December export. Archive only
      // exact matches once, so future edits (even a deliberate revert) win.
      const archive = 'portfolio.one-pager.merged-copy.2026-12-16'
      const snapshot = drafts.getSnapshot()
      const merged = Object.entries(mergedCopyDrafts).filter(([key, text]) => snapshot[key] === text)
      try {
        if (localStorage.getItem(archive) !== null) return
        localStorage.setItem(archive, JSON.stringify(Object.fromEntries(merged)))
        for (const [key, text] of merged) {
          // Another tab may have edited this field since the snapshot.
          if (storedText(localStorage.getItem(copyStoragePrefix + key)) === text)
            drafts.change(key, sources.get(key)!)
        }
      } catch {
        // Leave drafts alone when the browser cannot save the backup.
      }
    },
    projectGroups(drafts: CopyDrafts, order: ProjectOrder = {}): OnePagerGroup[] {
      return onePagerGroups.map(group => ({
        ...group,
        title: metadataText(drafts[captionKey(group.id, 'category')] ?? '') || group.title,
        projects: order[group.id] ?? group.projects,
      }))
    },
    projectTitle(id: string, drafts: CopyDrafts) {
      const key = captionKey(id, 'title')
      return metadataText(drafts[key] ?? '') || publishedMarkdown.get(key) || id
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
      const headline = drafts[introDraftKey]
      const biography = drafts[biographyDraftKey]
      const page: Partial<Pick<typeof pageCopy, typeof pageFields[number]>> = {}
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
