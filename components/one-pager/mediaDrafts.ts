import { annotationScopes, type AnnotationScope, type SlideAnnotation } from '../mosaic/annotations'
import type { CursorDemo } from '../comparison/types'
import { validateSegmentSpeed } from '../mosaic/composition'
import type { MosaicProject, MosaicSegment, OverlayIconTone } from '../mosaic/types'
import type { NoteChanges } from './noteDrafts'
import { removeSavedOverrides } from './propertyReset'
import { applyMediaChanges, orderedMedia, resolveIdOrder, type MediaChanges, type SlideMediaPatch } from './publishedMedia'

const prefix = 'portfolio.one-pager.slide-media.v1/'
type SlideField = 'segments' | 'cursorDemo' | AnnotationScope
type SlideSource = {
  projectId: string
  mediaId: string
  field: SlideField
  value: MosaicSegment[] | SlideAnnotation[] | CursorDemo
}
type Source = SlideSource
  | { projectId: string; field: 'overlayIconTone'; value: OverlayIconTone }
  | { projectId: string; field: 'slideOrder'; value: string[] }
type ProjectPatch = Omit<NonNullable<MediaChanges['projects']>[string], 'slides'>
type Patch = SlideMediaPatch & ProjectPatch
type Drafts = Record<string, Patch>
export type MediaDraftStore = ReturnType<typeof createMediaDraftStore>

function fieldKey(projectId: string, mediaId: string, field: SlideField) {
  return [projectId, mediaId, field].map(encodeURIComponent).join('/')
}

function iconToneKey(projectId: string) {
  return `${encodeURIComponent(projectId)}/overlayIconTone`
}

function slideOrderKey(projectId: string) {
  return `${encodeURIComponent(projectId)}/slideOrder`
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function timeRange(value: Record<string, unknown>) {
  return finite(value.start) && finite(value.end) && value.start >= 0 && value.start < value.end
}

function isAnnotation(value: unknown): value is SlideAnnotation {
  if (!record(value) || !record(value.rect)) return false
  const { x, y, width, height } = value.rect
  return (
    typeof value.id === 'string' &&
    !!value.id &&
    typeof value.title === 'string' &&
    !!value.title.trim() &&
    typeof value.markdown === 'string' &&
    finite(x) &&
    x >= 0 &&
    finite(y) &&
    y >= 0 &&
    finite(width) &&
    width > 0 &&
    x + width <= 1 &&
    finite(height) &&
    height > 0 &&
    y + height <= 1 &&
    (value.time === undefined || (record(value.time) && timeRange(value.time)))
  )
}

function isSegment(value: unknown): value is MosaicSegment {
  if (!record(value) || !timeRange(value)) return false
  const { composition, speed, fadeInColor, fadeOutColor } = value
  const isPoint = (point: unknown) => record(point) && finite(point.x) && finite(point.y)
  const isColor = (color: unknown) => color === undefined || color === 'black' || color === 'white'
  return (
    (value.id === undefined || typeof value.id === 'string') &&
    typeof value.fadeIn === 'boolean' &&
    typeof value.fadeOut === 'boolean' &&
    isColor(fadeInColor) &&
    isColor(fadeOutColor) &&
    (speed === undefined || (finite(speed) && validateSegmentSpeed(speed) === null)) &&
    (composition === undefined ||
      (record(composition) &&
        finite(composition.zoom) &&
        isPoint(composition.focal) &&
        isPoint(composition.target)))
  )
}

// Optional source properties may be absent after a JSON round trip.
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, index) => equal(item, b[index]))
  if (!record(a) || !record(b)) return false
  return (
    Object.keys(a).every(key => equal(a[key], b[key])) &&
    Object.keys(b).every(key => key in a || b[key] === undefined)
  )
}

export const cursorDemoFields = [
  { key: 'x', label: 'Target X', min: 0, max: 100, step: 0.1, unit: '%' },
  { key: 'y', label: 'Target Y', min: 0, max: 100, step: 0.1, unit: '%' },
  { key: 'delaySeconds', label: 'Cursor demo delay', min: 0, max: 5, step: 0.1, unit: 's' },
  { key: 'holdSeconds', label: 'Hold', min: 0, max: 30, step: 0.1, unit: 's' },
  { key: 'replaySeconds', label: 'Mobile replay interval', min: 1, max: 60, step: 0.1, unit: 's' },
] as const

function isCursorDemo(value: unknown): value is CursorDemo {
  return record(value) && cursorDemoFields.every(({ key, min, max }) => {
    const number = value[key]
    return finite(number) && number >= min && number <= max
  })
}

function fieldPatch(field: Source['field'], value: unknown): Patch | undefined {
  if (field === 'overlayIconTone')
    return value === 'light' || value === 'dark' ? { overlayIconTone: value } : undefined
  if (field === 'cursorDemo') return isCursorDemo(value) ? { cursorDemo: value } : undefined
  if (!Array.isArray(value)) return
  if (field === 'slideOrder') return value.every(id => typeof id === 'string') ? { slideOrder: value } : undefined
  if (field === 'segments') return value.every(isSegment) ? { segments: value } : undefined
  if (value.every(isAnnotation) && new Set(value.map(item => item.id)).size === value.length)
    return { annotations: { [field]: value } }
}

export function createMediaDraftStore(projects: MosaicProject[]) {
  const sources = new Map<string, Source>()
  for (const project of projects) {
    sources.set(iconToneKey(project.id), {
      projectId: project.id, field: 'overlayIconTone', value: project.overlayIconTone ?? 'dark',
    })
    if (project.media.length > 1) sources.set(slideOrderKey(project.id), {
      projectId: project.id, field: 'slideOrder', value: project.media.map(slide => slide.id),
    })
    for (const media of project.media) {
      const register = (field: SlideField, value: SlideSource['value']) => {
        sources.set(fieldKey(project.id, media.id, field), {
          projectId: project.id,
          mediaId: media.id,
          field,
          value,
        })
      }
      if (media.video) register('segments', media.segments ?? [])
      if (media.comparison?.after.hover) register('cursorDemo', media.comparison.after.hover.cursor)
      for (const scope of annotationScopes) {
        if (scope === 'slide' || media.comparison) register(scope, media.annotations?.[scope] ?? [])
      }
    }
  }

  const empty: Drafts = {}
  const listeners = new Set<() => void>()
  // Keep edits copyable even if the browser rejects a storage write.
  const memoryOnly = new Map<string, Patch | undefined>()
  let snapshot: Drafts | undefined

  function read(): Drafts {
    const next: Drafts = {}
    try {
      sources.forEach((source, key) => {
        if (memoryOnly.has(key)) {
          const pending = memoryOnly.get(key)
          if (pending) next[key] = pending
          return
        }
        const raw = localStorage.getItem(prefix + key)
        if (raw === null) return
        let value: unknown
        try {
          value = JSON.parse(raw)
        } catch {
          return
        }
        // Older cursor drafts predate the delay slider. Keep their target and timing edits.
        if (source.field === 'cursorDemo' && record(value) && !('delaySeconds' in value)) {
          value.delaySeconds = 0
        }
        const patch = fieldPatch(source.field, value)
        if (!patch) return
        if (source.field === 'slideOrder' && patch.slideOrder) {
          patch.slideOrder = resolveIdOrder(source.value, patch.slideOrder)
          value = patch.slideOrder
        }
        if (!equal(source.value, value)) next[key] = patch
      })
    } catch {
      return snapshot ?? empty
    }
    return next
  }

  function getSnapshot() {
    return (snapshot ??= read())
  }

  function publish(next: Drafts) {
    if (equal(snapshot, next)) return
    snapshot = next
    listeners.forEach(listener => listener())
  }

  function refresh(event: StorageEvent) {
    if (event.key === null || event.key.startsWith(prefix)) publish(read())
  }

  function change(key: string, value: Source['value']) {
    const source = sources.get(key)
    if (!source) return
    const patch = fieldPatch(source.field, value)
    if (!patch) return
    const current = getSnapshot()
    const changed = !equal(source.value, value)
    const nextPatch = changed ? patch : undefined
    if (equal(current[key], nextPatch)) return
    const next = { ...current }
    if (nextPatch) next[key] = structuredClone(nextPatch)
    else delete next[key]
    try {
      // Independent keys let another tab edit a different field at the same time.
      if (changed) localStorage.setItem(prefix + key, JSON.stringify(value))
      else localStorage.removeItem(prefix + key)
      memoryOnly.delete(key)
    } catch {
      memoryOnly.set(key, next[key])
    }
    publish(next)
  }

  function changes(drafts: Drafts): MediaChanges {
    const result: MediaChanges = {}
    for (const [key, patch] of Object.entries(drafts)) {
      const source = sources.get(key)!
      const projects = (result.projects ??= {})
      const project = (projects[source.projectId] ??= {})
      if (source.field === 'overlayIconTone') {
        project.overlayIconTone = patch.overlayIconTone
        continue
      }
      if (source.field === 'slideOrder') {
        project.slideOrder = patch.slideOrder
        continue
      }
      const slides = (project.slides ??= {})
      const slide = (slides[source.mediaId] ??= {})
      if (patch.segments) slide.segments = patch.segments
      if (patch.cursorDemo) slide.cursorDemo = patch.cursorDemo
      if (patch.annotations) slide.annotations = { ...slide.annotations, ...patch.annotations }
    }
    return result
  }

  function getAnnotations(projectId: string, mediaId: string, scope: AnnotationScope) {
    const key = fieldKey(projectId, mediaId, scope)
    const published = sources.get(key)?.value as SlideAnnotation[] | undefined
    return getSnapshot()[key]?.annotations?.[scope] ?? published ?? []
  }

  return {
    getAnnotations,
    getSnapshot,
    getServerSnapshot: () => empty,
    resetAll() {
      removeSavedOverrides(Array.from(sources.keys(), id => prefix + id))
      memoryOnly.clear()
      publish(empty)
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      if (listeners.size === 1) {
        window.addEventListener('storage', refresh)
        publish(read())
      }
      return () => {
        listeners.delete(listener)
        if (!listeners.size) window.removeEventListener('storage', refresh)
      }
    },
    overlayIconTone(projectId: string): OverlayIconTone {
      const key = iconToneKey(projectId)
      const source = sources.get(key)
      return getSnapshot()[key]?.overlayIconTone ?? (source?.field === 'overlayIconTone' ? source.value : 'dark')
    },
    changeOverlayIconTone(projectId: string, tone: OverlayIconTone) {
      change(iconToneKey(projectId), tone)
    },
    orderedMedia(project: MosaicProject) {
      const key = slideOrderKey(project.id)
      const source = sources.get(key)
      return orderedMedia(project, getSnapshot()[key]?.slideOrder ?? (source?.field === 'slideOrder' ? source.value : undefined))
    },
    changeSlideOrder(projectId: string, order: readonly string[]) {
      const key = slideOrderKey(projectId)
      const source = sources.get(key)
      if (source?.field !== 'slideOrder') return
      // A live save must include every slide exactly once.
      if (!equal(order, resolveIdOrder(source.value, order))) return
      change(key, [...order])
    },
    changeSegments(projectId: string, mediaId: string, segments: MosaicSegment[] | undefined) {
      change(fieldKey(projectId, mediaId, 'segments'), segments ?? [])
    },
    cursorDemo(projectId: string, mediaId: string) {
      return getSnapshot()[fieldKey(projectId, mediaId, 'cursorDemo')]?.cursorDemo
    },
    changeCursorDemo(projectId: string, mediaId: string, cursor: CursorDemo) {
      change(fieldKey(projectId, mediaId, 'cursorDemo'), cursor)
    },
    changeAnnotationText(projectId: string, mediaId: string, scope: AnnotationScope, id: string, field: 'title' | 'markdown', value: string) {
      if (field === 'title' && !value.trim()) return
      const key = fieldKey(projectId, mediaId, scope)
      const notes = getAnnotations(projectId, mediaId, scope)
      if (!notes.some(note => note.id === id)) return
      change(key, notes.map(note => note.id === id ? { ...note, [field]: value } : note))
    },
    changeAnnotations(
      projectId: string,
      mediaId: string,
      scope: AnnotationScope,
      items: SlideAnnotation[],
    ) {
      change(fieldKey(projectId, mediaId, scope), items)
    },
    apply(current: MosaicProject[], drafts: Drafts) {
      return applyMediaChanges(current, changes(drafts))
    },
    changes,
  }
}

type TextProject = NonNullable<NoteChanges['projects']>[string]
type TextSlide = NonNullable<TextProject['slides']>[string]
type CombinedChanges = Omit<NoteChanges, 'projects'> & {
  projects?: Record<
    string,
    Omit<TextProject, 'slides'> & ProjectPatch & {
      slides?: Record<string, TextSlide & SlideMediaPatch>
    }
  >
}

export function mergeMediaChanges(text: NoteChanges, media: MediaChanges): CombinedChanges {
  if (!media.projects) return text
  const projects: NonNullable<CombinedChanges['projects']> = { ...text.projects }
  for (const [projectId, project] of Object.entries(media.projects)) {
    const merged = { ...projects[projectId] }
    if (project.overlayIconTone) merged.overlayIconTone = project.overlayIconTone
    if (project.slideOrder) merged.slideOrder = project.slideOrder
    if (project.slides) {
      const slides = (merged.slides = { ...merged.slides })
      for (const [id, patch] of Object.entries(project.slides))
        slides[id] = { ...slides[id], ...patch }
    }
    projects[projectId] = merged
  }
  return { ...text, projects }
}
