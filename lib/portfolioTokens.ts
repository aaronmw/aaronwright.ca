import type { CSSProperties } from 'react'

// Geometry shared by CSS layout and navigation calculations.
// 44px controls snap to 45px so the five-cell logo has whole, odd 9px strokes.
const inputHeightPx = 45
const projectGapPx = 36
const avatarDiameterVmin = 20
export const portfolioGeometry = {
  inputHeightPx,
  strokePx: inputHeightPx / 5,
  navigationSlotPx: 52,
  introMinHeightVh: 30,
  heroMaxHeightVh: 42,
  mobileAvatarDiameterVmin: 40,
} as const

// Numeric inputs are also the development panel's reset values.
export const designSizes = {
  '--input-height': [inputHeightPx, 'px'],
  '--portfolio-content-width': [80, 'rem'],
  '--one-pager-card-size': [60, 'vmin'],
  '--avatar-diameter': [avatarDiameterVmin, 'vmin'],
  '--portfolio-gutter-min': [18, 'px'],
  '--portfolio-gutter-fluid': [3.5, 'vw'],
  '--portfolio-gutter-max': [45, 'px'],
  '--portfolio-project-gap': [projectGapPx, 'px'],
  '--portfolio-copy-size': [1.125, 'rem'],
  '--portfolio-copy-leading': [1.6, ''],
  '--portfolio-bio-leading': [1.65, ''],
  '--portfolio-copy-weight': [400, ''],
  '--portfolio-heading-weight': [700, ''],
  '--portfolio-project-min': [1.5, 'rem'],
  '--portfolio-project-fluid': [2.5, 'vw'],
  '--portfolio-project-max': [2, 'rem'],
  '--portfolio-section-min': [1.5, 'rem'],
  '--portfolio-section-fluid': [3.5, 'vw'],
  '--portfolio-section-max': [2.5, 'rem'],
  '--portfolio-display-min': [2, 'rem'],
  '--portfolio-display-fluid': [5, 'vw'],
  '--portfolio-display-max': [3.5, 'rem'],
} as const

// Milliseconds are the source of truth. Keep distinct animation roles tunable.
export const portfolioMotion = {
  feedback: 150,
  gallery: 400,
  cursorTravel: 650,
  cursorDissolve: 300,
  playbackTempo: 1000,
  dockMask: 500,
  appearancePosition: 220,
  notesFade: 200,
  regionReveal: 750,
  playbackFlash: 2400,
  playbackFlashReduced: 2000,
  snake: 1200,
  headerExit: 300,
  headerPart: 600,
  headerStagger: 200,
  entranceTravel: 650,
  entranceStagger: 85,
  entranceCorners: 180,
  entranceHold: 500,
  entranceFill: 90,
  mosaicLogo: 450,
  mosaicMediaReveal: 350,
  menuHover: 140,
  menu: 300,
  link: 160,
  theme: 180,
  state: 200,
  navigation: 300,
  navigationPreviewDelay: 300,
  navigationPreviewDraw: 250,
  narrative: 280,
  reduced: 120,
  identity: 300,
  helper: 300,
  loading: 300,
  backdropEnter: 450,
  backdropExit: 150,
  mediaFilter: 1000,
  mediaPadding: 500,
  thumbnail: 500,
  descriptionDelay: 500,
  pending: 800,
  scroll: 600,
  viewerTransform: 360,
  viewerChrome: 240,
  galleryNotesExpand: 360,
  galleryNotesReveal: 240,
  viewerFade: 120,
  viewerControlsEnter: 140,
  viewerControlsReducedEnter: 100,
  viewerControlsEnterDelay: 140,
  viewerControlsExit: 120,
  viewerControlsReducedExit: 80,
  viewerSwipe: 260,
  viewerNavigation: 220,
  viewerZoom: 180,
} as const

// These values retain the existing order within each element's stacking context.
export const portfolioLayers = {
  cardMedia: -20,
  cardShade: -10,
  scrim: -10,
  viewerControls: 1,
  content: 10,
  focusedControl: 15,
  overlay: 20,
  mediaControls: 30,
  compactIdentity: 35,
  navigation: 40,
  identity: 45,
  frame: 50,
  appearance: 65,
  loading: 100,
  helper: 110,
  viewer: 9999,
  // Match React Aria's existing portal layer, overriding its inline default.
  menu: 100000,
  tooltip: 100000,
} as const

export type MotionName = keyof typeof portfolioMotion

export function motionProperty(
  name: MotionName,
): `--portfolio-motion-${string}` {
  return `--portfolio-motion-${tokenName(name)}`
}

// Read only the authored inline token or its preview at the start of an effect.
// No computed-style flush or dependency on the editor in production.
export function motionMs(name: MotionName) {
  if (typeof document !== 'undefined') {
    const raw = document.documentElement?.style?.getPropertyValue(
      motionProperty(name),
    )
    if (raw && /^\d+(?:\.\d+)?ms$/.test(raw)) return parseFloat(raw)
  }
  return portfolioMotion[name]
}

function tokenName(name: string) {
  return name.replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`)
}

// Render once on <html>; portals inherit the same tokens as the main portfolio.
export const portfolioTokenStyle = {
  ...Object.fromEntries(
    Object.entries(designSizes).map(([name, [value, unit]]) => [
      name,
      `${value}${unit}`,
    ]),
  ),
  '--input-height': `var(--portfolio-mobile-input-height, ${inputHeightPx}px)`,
  '--portfolio-project-gap': `var(--portfolio-mobile-project-gap, ${projectGapPx}px)`,
  '--avatar-diameter': `var(--portfolio-mobile-avatar-diameter, ${avatarDiameterVmin}vmin)`,
  '--portfolio-avatar-phone-size': `${portfolioGeometry.mobileAvatarDiameterVmin}vmin`,
  '--portfolio-logo-size': 'var(--input-height)',
  '--logo-stroke-width': 'calc(var(--portfolio-logo-size) / 5)',
  '--portfolio-logo-half': 'calc(var(--portfolio-logo-size) / 2)',
  '--portfolio-tree-indent': `${inputHeightPx / 2}px`,
  '--portfolio-control-size': 'var(--input-height)',
  '--portfolio-navigation-content-size': `${portfolioGeometry.navigationSlotPx}px`,
  '--one-pager-intro-min-height': `${portfolioGeometry.introMinHeightVh}vh`,
  '--one-pager-hero-max-height': `${portfolioGeometry.heroMaxHeightVh}vh`,
  ...Object.fromEntries(
    Object.entries(portfolioMotion).map(([name, milliseconds]) => [
      motionProperty(name as MotionName),
      `${milliseconds}ms`,
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(portfolioLayers).map(([name, layer]) => [
      `--portfolio-layer-${tokenName(name)}`,
      layer,
    ]),
  ),
} as CSSProperties
