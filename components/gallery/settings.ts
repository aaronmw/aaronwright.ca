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
  dividerRestingTilt: 0,
  redesignHoverAnimation: true,
  hoverTravel: 20,
  hoverCycle: 2,
  hoverRamp: 1,
  hoverRampDown: 0.32,
  hoverTilt: 6,
  tilt: 6,
  hoverScale: 1.04,
  inactiveOpacity: 0.22,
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
