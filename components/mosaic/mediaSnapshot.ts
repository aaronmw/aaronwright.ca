import { captureComparisonSurface } from '../comparison/snapshot'
import { galleryOpeningGeometry } from '../gallery/openingGeometry'
import type { MosaicOrigin } from './types'

export function captureComparisonCanvas(
  root: HTMLElement,
): HTMLCanvasElement | null {
  const comparison = root.querySelector<HTMLElement>('[data-image-comparison]')
  return comparison ? captureComparisonSurface(comparison) : null
}

/** Copy the painted frame without synchronously encoding a full-size image. */
export function captureVideoCanvas(
  video: HTMLVideoElement,
): HTMLCanvasElement | null {
  try {
    const held = video.parentElement?.querySelector<HTMLCanvasElement>(
      '[data-mosaic-video-frame]:not([hidden])',
    )
    const source = held && held.width && held.height ? held : video
    if (
      source === video &&
      (video.readyState < 2 || !video.videoWidth || !video.videoHeight)
    )
      return null
    const canvas = document.createElement('canvas')
    canvas.width = source === video ? video.videoWidth : source.width
    canvas.height = source === video ? video.videoHeight : source.height
    const context = canvas.getContext('2d')
    if (!context) return null
    if (video.style.filter) context.filter = video.style.filter
    context.drawImage(source, 0, 0)
    return canvas
  } catch {
    // The caller retains the ordinary poster when a frame cannot be copied.
    return null
  }
}

/** Expand the media that is actually visible, including held frames. */
export function captureMosaicOrigin(
  tile: HTMLButtonElement,
  fallback: string,
  { opening = false } = {},
): MosaicOrigin {
  const media = tile.querySelector<HTMLElement>('[data-mosaic-media]')
  const video = tile.querySelector<HTMLVideoElement>('[data-mosaic-video]')
  const state = video?.closest<HTMLElement>('[data-mosaic-video-state]')
    ?.dataset.mosaicVideoState
  const showingVideo = video && (state === 'playing' || state === 'paused')
  const videoTime = showingVideo ? video.currentTime : undefined
  const frame = showingVideo
    ? captureVideoCanvas(video)
    : opening ? null : captureComparisonCanvas(tile)
  const geometry = opening && media ? galleryOpeningGeometry(tile, media) : undefined
  return {
    ...(geometry ?? {
      tile: tile.getBoundingClientRect().toJSON(),
      media: (media ?? tile).getBoundingClientRect().toJSON(),
    }),
    poster: tile.querySelector<HTMLImageElement>('img[data-media-preview]')?.currentSrc || fallback,
    ...(frame ? { frame } : {}),
    ...(frame && Number.isFinite(videoTime) ? { videoTime } : {}),
  }
}
