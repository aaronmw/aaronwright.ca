import { readComparisonDrafts } from '../gallery/comparisonDrafts'
import { projectSlideNotes } from '../mosaic/projectSlides'
import type { ComparisonState, MosaicProject } from '../mosaic/types'

const prefix = 'portfolio.one-pager.notes-text.v1/'
const legacyKey = 'portfolio.one-pager.comparison-blurbs.v1'
const comparisonFields = ['before', 'midpoint', 'after'] as const
type NoteField = 'markdown' | ComparisonState
type Drafts = Record<string, string>
type SlidePatch = Partial<Record<NoteField, string>>

function noteKey(projectId: string, slideId: string, field: NoteField) {
  return [projectId, slideId, field].join('/')
}

export function createNoteDraftStore(
  projects: MosaicProject[],
  descriptions: Record<string, string>,
) {
  const notes = projects.flatMap(project =>
    project.media.flatMap(media => {
      const fields: readonly NoteField[] = media.comparison
        ? comparisonFields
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
          field,
          key: noteKey(project.id, media.id, field),
          source,
          published,
        }
      })
    }),
  )
  const byKey = new Map(notes.map(note => [note.key, note]))
  const empty: Drafts = {}
  const listeners = new Set<() => void>()
  let snapshot: Drafts | undefined

  function read(): Drafts {
    const next: Drafts = {}
    try {
      const legacy = readComparisonDrafts(localStorage.getItem(legacyKey))
      for (const note of notes) {
        const stored = localStorage.getItem(prefix + note.key)
        let value: unknown
        if (stored !== null) {
          // null explicitly restores the source, including over an older comparison draft.
          try {
            value = JSON.parse(stored)
          } catch {
            continue
          }
        } else if (note.field !== 'markdown') {
          const old = legacy[note.projectId]?.[note.field]
          if (old !== note.published) value = old
        }
        if (typeof value === 'string' && value !== note.source)
          next[note.key] = value
      }
    } catch {
      return snapshot ?? empty
    }
    return next
  }

  function getSnapshot() {
    return (snapshot ??= read())
  }

  function publish(next: Drafts) {
    snapshot = next
    listeners.forEach(listener => listener())
  }

  function refresh(event: StorageEvent) {
    if (
      event.key === null ||
      event.key === legacyKey ||
      event.key.startsWith(prefix)
    )
      publish(read())
  }

  return {
    note(projectId: string, slideId: string, field: NoteField) {
      return byKey.get(noteKey(projectId, slideId, field))!
    },
    getSnapshot,
    getServerSnapshot: () => empty,
    subscribe(listener: () => void) {
      listeners.add(listener)
      if (listeners.size === 1) window.addEventListener('storage', refresh)
      return () => {
        listeners.delete(listener)
        if (!listeners.size) window.removeEventListener('storage', refresh)
      }
    },
    change(key: string, text: string) {
      const note = byKey.get(key)!
      const drafts = getSnapshot()
      if ((drafts[key] ?? note.source) === text) return
      const next = { ...drafts }
      if (text === note.source) delete next[key]
      else next[key] = text
      try {
        // Each box owns a key, so editing another box in a second tab cannot overwrite it.
        localStorage.setItem(prefix + key, JSON.stringify(next[key] ?? null))
      } catch {
        // Keep the draft and its clipboard export available in this tab.
      }
      publish(next)
    },
    exportChanges(drafts: Drafts) {
      const changed: Record<string, { slides: Record<string, SlidePatch> }> = {}
      for (const { key, projectId, slideId, field } of notes) {
        if (drafts[key] === undefined) continue
        const project = (changed[projectId] ??= { slides: {} })
        const slide = (project.slides[slideId] ??= {})
        slide[field] = drafts[key]
      }
      return Object.keys(changed).length
        ? JSON.stringify({ projects: changed }, null, 2)
        : ''
    },
    comparisonCopy(project: MosaicProject, drafts: Drafts) {
      const slide = project.media.find(media => media.comparison)
      if (!slide || !project.comparisonBlurbs) return project
      const copy = { ...project.comparisonBlurbs }
      for (const field of comparisonFields) {
        const note = byKey.get(noteKey(project.id, slide.id, field))!
        copy[field] = drafts[note.key] ?? note.source
      }
      return { ...project, comparisonBlurbs: copy }
    },
  }
}
