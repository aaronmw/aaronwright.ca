export type GalleryPreset = 'straight' | 'angled' | 'cover-flow'
export type GalleryMediaMode = 'stills' | 'segments'

export type GallerySettings = {
  height: number
  gap: number
  angle: number
  thickness: number
  tilt: number
  hoverScale: number
  inactiveOpacity: number
}

const shared: GallerySettings = {
  height: 420,
  gap: 36,
  angle: 0,
  thickness: 8,
  tilt: 6,
  hoverScale: 1.04,
  inactiveOpacity: 0.22,
}

export const galleryPresets: Record<
  GalleryPreset,
  {
    label: string
    settings: GallerySettings
  }
> = {
  'straight': { label: 'Straight shelf', settings: shared },
  'angled': { label: 'Angled shelf', settings: { ...shared, angle: 24 } },
  'cover-flow': { label: 'Cover Flow', settings: { ...shared, angle: 35 } },
}

export const DEFAULT_GALLERY_PRESET: GalleryPreset = 'straight'
export const DEFAULT_GALLERY_MEDIA_MODE: GalleryMediaMode = 'stills'

export function galleryAngle(
  preset: GalleryPreset,
  angle: number,
  index: number,
  center: number,
) {
  return preset === 'cover-flow' ? Math.sign(center - index) * angle : -angle
}

export function activeGalleryIndex(
  center: number,
  hovered: number | null,
  focused: number | null,
) {
  return focused ?? hovered ?? center
}

export function galleryMediaActive(
  mode: GalleryMediaMode,
  visible: boolean,
  index: number,
  active: number,
) {
  return visible && (mode === 'segments' || index === active)
}
