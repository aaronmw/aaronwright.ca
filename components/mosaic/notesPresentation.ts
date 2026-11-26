import type { MosaicBlurbPosition } from './types'
import { DEFAULT_MOSAIC_BLURB_POSITION } from './blurbPosition'

export type NotesPresentation = 'default' | 'gallery'
export type GalleryNotesPosition = {
  vertical: 'top' | 'bottom'
  horizontal: 'left' | 'right'
}
export type NotesExitHandle = {
  prepareExit: (signal: AbortSignal) => Promise<void>
}

export function galleryNotesPosition(
  position?: MosaicBlurbPosition,
): GalleryNotesPosition {
  const value = position ?? DEFAULT_MOSAIC_BLURB_POSITION
  return {
    vertical: value.vertical,
    horizontal: value.horizontal === 'right' ? 'right' : 'left',
  }
}

/** The existing viewer preparation gate keeps snapshots after the Notes exit. */
export async function prepareNotesClose(
  signal: AbortSignal,
  notes: NotesExitHandle | null,
  prepareMedia?: (signal: AbortSignal) => Promise<void>,
) {
  if (signal.aborted) return
  await notes?.prepareExit(signal)
  if (!signal.aborted) await prepareMedia?.(signal)
}
