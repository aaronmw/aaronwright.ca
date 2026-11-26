import type { GalleryNotesPosition } from '../mosaic/notesPresentation'

export type GalleryNotesPositions = Record<string, GalleryNotesPosition>

/** Paste exported project positions here; Gallery alone consumes this registry. */
export const authoredGalleryNotes: {
  projects: Record<string, { blurbPosition: GalleryNotesPosition }>
} = { projects: {} }

export function serializeNotesPositions(positions: GalleryNotesPositions) {
  return JSON.stringify(
    {
      projects: Object.fromEntries(
        Object.entries(positions).map(([id, blurbPosition]) => [
          id,
          { blurbPosition },
        ]),
      ),
    },
    null,
    2,
  )
}
