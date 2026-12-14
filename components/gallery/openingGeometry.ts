import type { MosaicOrigin } from '../mosaic/types'

/** Capture the flat layout and the perspective applied to it separately. */
export function galleryOpeningGeometry(
  tile: HTMLElement,
  media: HTMLElement,
): Pick<MosaicOrigin, 'tile' | 'media' | 'pose'> | undefined {
  const slot = tile.closest<HTMLElement>('[data-gallery-slot]')
  const plane = tile.parentElement
  if (!slot || !plane) return
  const transform = getComputedStyle(plane).transform
  if (transform === 'none') return

  const bounds = slot.getBoundingClientRect()
  const style = getComputedStyle(slot)
  // The one-pager scales the whole project row's contents as it scrolls.
  const scale = bounds.width / parseFloat(style.width)
  if (!Number.isFinite(scale) || scale <= 0) return
  const frame = getComputedStyle(media)
  return {
    tile: bounds.toJSON(),
    media: {
      left: bounds.left + parseFloat(frame.left) * scale,
      top: bounds.top + parseFloat(frame.top) * scale,
      width: parseFloat(frame.width) * scale,
      height: parseFloat(frame.height) * scale,
    },
    pose: { transform, perspective: parseFloat(style.perspective) * scale },
  }
}
