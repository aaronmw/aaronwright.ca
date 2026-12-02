import { annotationScopes, type AnnotationScope, type SlideAnnotation } from '../mosaic/annotations'
import { validateSegmentSpeed } from '../mosaic/composition'
import type { MosaicProject, MosaicSegment } from '../mosaic/types'
import type { NoteChanges } from './noteDrafts'
import { applyMediaChanges, type MediaChanges, type SlideMediaPatch } from './publishedMedia'

const prefix = 'portfolio.one-pager.slide-media.v1/'
type Field = 'segments' | AnnotationScope
type Source = {
  projectId: string
  mediaId: string
  field: Field
  list: MosaicSegment[] | SlideAnnotation[]
}
type Drafts = Record<string, SlideMediaPatch>

function fieldKey(projectId: string, mediaId: string, field: Field) {
  return [projectId, mediaId, field].map(encodeURIComponent).join('/')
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

function listPatch(field: Field, list: unknown): SlideMediaPatch | undefined {
  if (!Array.isArray(list)) return
  if (field === 'segments') return list.every(isSegment) ? { segments: list } : undefined
  if (list.every(isAnnotation) && new Set(list.map(item => item.id)).size === list.length)
    return { annotations: { [field]: list } }
}

export function createMediaDraftStore(projects: MosaicProject[]) {
  const sources = new Map<string, Source>()
  for (const project of projects) {
    for (const media of project.media) {
      const register = (field: Field, list: Source['list']) => {
        sources.set(fieldKey(project.id, media.id, field), {
          projectId: project.id,
          mediaId: media.id,
          field,
          list,
        })
      }
      if (media.video) register('segments', media.segments ?? [])
      for (const scope of annotationScopes) {
        if (scope === 'slide' || media.comparison) register(scope, media.annotations?.[scope] ?? [])
      }
    }
  }

  const empty: Drafts = {}
  const listeners = new Set<() => void>()
  // Keep edits copyable even if the browser rejects a storage write.
  const memoryOnly = new Map<string, SlideMediaPatch | undefined>()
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
        let list: unknown
        try {
          list = JSON.parse(raw)
        } catch {
          return
        }
        if (equal(source.list, list)) return
        const patch = listPatch(source.field, list)
        if (patch) next[key] = patch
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

  function change(projectId: string, mediaId: string, field: Field, list: Source['list']) {
    const key = fieldKey(projectId, mediaId, field)
    const source = sources.get(key)
    if (!source) return
    const patch = listPatch(field, list)
    if (!patch) return
    const current = getSnapshot()
    const changed = !equal(source.list, list)
    const nextPatch = changed ? patch : undefined
    if (equal(current[key], nextPatch)) return
    const next = { ...current }
    if (nextPatch) next[key] = structuredClone(nextPatch)
    else delete next[key]
    try {
      // Each list has a key so another tab can change a separate phase or segments.
      if (changed) localStorage.setItem(prefix + key, JSON.stringify(list))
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
      const { projectId, mediaId } = sources.get(key)!
      const projects = (result.projects ??= {})
      const { slides } = (projects[projectId] ??= { slides: {} })
      const slide = (slides[mediaId] ??= {})
      if (patch.segments) slide.segments = patch.segments
      if (patch.annotations) slide.annotations = { ...slide.annotations, ...patch.annotations }
    }
    return result
  }

  return {
    getSnapshot,
    getServerSnapshot: () => empty,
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
    changeSegments(projectId: string, mediaId: string, segments: MosaicSegment[] | undefined) {
      change(projectId, mediaId, 'segments', segments ?? [])
    },
    changeAnnotations(
      projectId: string,
      mediaId: string,
      scope: AnnotationScope,
      items: SlideAnnotation[],
    ) {
      change(projectId, mediaId, scope, items)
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
    Omit<TextProject, 'slides'> & {
      slides?: Record<string, TextSlide & SlideMediaPatch>
    }
  >
}

export function mergeMediaChanges(text: NoteChanges, media: MediaChanges): CombinedChanges {
  if (!media.projects) return text
  const projects: NonNullable<CombinedChanges['projects']> = { ...text.projects }
  for (const [projectId, project] of Object.entries(media.projects)) {
    const copy = projects[projectId]
    const slides = { ...copy?.slides }
    for (const [id, patch] of Object.entries(project.slides))
      slides[id] = { ...slides[id], ...patch }
    projects[projectId] = { ...copy, slides }
  }
  return { ...text, projects }
}
