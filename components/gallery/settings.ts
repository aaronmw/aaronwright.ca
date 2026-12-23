import type { CSSProperties } from 'react'

export type GalleryMediaMode = 'stills' | 'segments'

export const defaultPhaseTransitionSeconds = 1
export const defaultOpeningRevealSeconds = 1

export type GallerySettings = {
  angle: number
  thickness: number
  dividerFade: number
  dividerRestingTilt: number
  redesignHoverAnimation: boolean
  hoverTravel: number
  hoverCycle: number
  hoverRamp: number
  hoverRampDown: number
  hoverTilt: number
  tilt: number
  hoverScale: number
  inactiveOpacity: number
}

export const defaultCardSettings: GallerySettings = {
  angle: 0,
  thickness: 8,
  dividerFade: 45,
  dividerRestingTilt: -10,
  redesignHoverAnimation: true,
  hoverTravel: 20,
  hoverCycle: 2,
  hoverRamp: 0.2,
  hoverRampDown: 1,
  hoverTilt: 6,
  tilt: 6,
  hoverScale: 1.04,
  inactiveOpacity: 0.22,
}

export function comparisonPreviewStyle({
  dividerRestingTilt = defaultCardSettings.dividerRestingTilt,
  dividerFade = defaultCardSettings.dividerFade,
}: Partial<Pick<GallerySettings, 'dividerRestingTilt' | 'dividerFade'>>) {
  return {
    '--comparison-resting-skew': `${-dividerRestingTilt}deg`,
    '--comparison-divider-fade': `${dividerFade}px`,
    '--comparison-fade-scale': dividerFade / defaultCardSettings.dividerFade,
  } as CSSProperties
}

export function redesignHoverRamp(duration: number, cycle: number) {
  if (!duration) return { phaseOffset: '0turn', easing: 'linear' }
  const fullSpeedTurns = duration / cycle
  const rampTurns = Math.min(fullSpeedTurns / 2, 0.25)
  // The loop starts on hover. Offset part of its travel during the ramp
  // so the divider starts moving left and reaches full speed by the first turn.
  const offset = fullSpeedTurns - rampTurns
  // Start at half the ramp's average speed. The offset's horizontal exit
  // tangent then lets the loop continue at full speed without a jump.
  const tangentEnd = offset / (fullSpeedTurns - rampTurns / 2)
  return {
    phaseOffset: `${offset}turn`,
    easing: `cubic-bezier(${tangentEnd / 2}, 0.5, ${tangentEnd}, 1)`,
  }
}

export function galleryMediaActive(
  mode: GalleryMediaMode,
  visible: boolean,
  index: number,
  active: number,
) {
  return visible && (mode === 'segments' || index === active)
}
