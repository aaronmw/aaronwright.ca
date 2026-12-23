import { portfolioImagePalette, portfolioSurfaceColors } from '@/lib/portfolioPalette'
import { contrastInk, controlTint, shade } from '@/lib/accentColors'
import type { ProjectAccentStyle } from '../mosaic/types'

export type OnePagerTheme = {
  background: string
  text: string
  muted: string
  fill?: string
}

export const onePagerIntroTheme: OnePagerTheme = {
  background: portfolioSurfaceColors.light,
  text: portfolioImagePalette.background,
  muted: '#78716c',
}

export function surfaceColors(theme: OnePagerTheme) {
  return {
    '--one-pager-light-surface': theme.background,
    '--one-pager-dark-surface': theme.text,
  }
}

function projectAccent(base: string): ProjectAccentStyle {
  const hover = shade(base, -40)
  return {
    '--portfolio-accent': base,
    '--portfolio-accent-decoration': base,
    '--portfolio-accent-hover': hover,
    '--portfolio-on-accent': contrastInk(base),
    '--portfolio-on-accent-hover': contrastInk(hover),
  }
}

export function projectTheme(base: string, muted: string, viewerBase = base) {
  const accentStyle = projectAccent(base)
  return {
    background: shade(base, 90),
    text: shade(base, -85),
    muted,
    fill: controlTint(base),
    accentStyle,
    viewerAccentStyle: viewerBase === base ? accentStyle : projectAccent(viewerBase),
  }
}

// Base colours are sampled from the card artwork. Secondary text is tuned for
// legibility across the scroll transition. Loopio uses a deeper teal in its viewer.
export const onePagerThemes = {
  'freshbooks': projectTheme('#0f75dd', '#3d6996'),
  'loopio': projectTheme('#00b3a7', '#28716c', '#007f77'),
  'aarons-toolbox': projectTheme('#a569ff', '#7b4dc0'),
  'nextphrase-dot-app': projectTheme('#d20027', '#b03e53'),
  'radio-app': projectTheme('#c8a96a', '#726549'),
  'gift-exchanges': projectTheme('#446e4b', '#566c59'),
  'cycles-dot-money': projectTheme('#ababab', '#9a9a9a'),
  'informal-systems': projectTheme('#0d2871', '#4b63a7'),
  'age-dot-fund': projectTheme('#33a051', '#437050'),
}

export function onePagerTheme(projectId: string): OnePagerTheme {
  return (
    onePagerThemes[projectId as keyof typeof onePagerThemes] ??
    onePagerIntroTheme
  )
}
