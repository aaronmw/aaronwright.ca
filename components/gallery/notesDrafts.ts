import type { MosaicProject } from '../mosaic/types'
import type { GalleryNotesPosition } from '../mosaic/notesPresentation'
import type { GalleryNotesPositions } from './notesPositions'

// Development entry only: production never imports or reads this storage key.
export const NOTES_DRAFT_KEY = 'portfolio.gallery.notes-positions.v1'
const empty: GalleryNotesPositions = {}

export function readNotesPositions(
  value: string | null,
): GalleryNotesPositions {
  try {
    const parsed = JSON.parse(value ?? 'null')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return {}
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, GalleryNotesPosition] => {
          const position = entry[1] as GalleryNotesPosition | null
          return Boolean(
            position &&
            ['top', 'bottom'].includes(position.vertical) &&
            ['left', 'right'].includes(position.horizontal),
          )
        },
      ),
    )
  } catch {
    return {}
  }
}

export function applyNotesPositions(
  projects: MosaicProject[],
  positions: GalleryNotesPositions,
) {
  return projects.map(project =>
    positions[project.id]
      ? { ...project, blurbPosition: positions[project.id] }
      : project,
  )
}

export function createNotesPositionStore(storageKey = NOTES_DRAFT_KEY) {
  let snapshot: GalleryNotesPositions | undefined
  const listeners = new Set<() => void>()
  function read() {
    try {
      snapshot = readNotesPositions(localStorage.getItem(storageKey))
    } catch {
      snapshot = {}
    }
    return snapshot
  }
  return {
    getServerSnapshot: () => empty,
    getSnapshot: () => snapshot ?? read(),
    subscribe(listener: () => void) {
      listeners.add(listener)
      const storage = (event: StorageEvent) => {
        if (event.key !== storageKey && event.key !== null) return
        read()
        listener()
      }
      window.addEventListener('storage', storage)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', storage)
      }
    },
    change(id: string, position: GalleryNotesPosition) {
      snapshot = { ...(snapshot ?? read()), [id]: position }
      try {
        localStorage.setItem(storageKey, JSON.stringify(snapshot))
      } catch {
        /* Live authoring still works without storage. */
      }
      listeners.forEach(listener => listener())
    },
  }
}
