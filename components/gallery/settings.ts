export type GalleryMediaMode = 'stills' | 'segments'

export const defaultPhaseTransitionSeconds = 1
export const defaultOpeningRevealSeconds = 1

export type GallerySettings = {
  angle: number
  thickness: number
  dividerFade: number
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
  // With uniform acceleration the ramp covers half the usual distance.
  // Longer ramps still finish at the first left turnaround (a quarter turn).
  const turns = Math.min(duration / (2 * cycle), 0.25)
  // Match the Bézier's exit slope to the loop's angular speed, one turn per cycle.
  const exitHandle = duration ? (turns * cycle) / duration : 0.5
  return {
    endPhase: `${-turns}turn`,
    easing: `cubic-bezier(0.333333, 0, ${1 - (2 / 3) * exitHandle}, 0.333333)`,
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
