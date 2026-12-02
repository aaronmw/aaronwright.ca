import type { ProjectAccentStyle } from '../mosaic/types'

export type OnePagerTheme = {
  background: string
  text: string
  muted: string
  tint100?: string
}

export const onePagerIntroTheme: OnePagerTheme = {
  background: '#ffffff',
  text: '#0c0a09',
  muted: '#78716c',
}

export function surfaceColors(theme: OnePagerTheme) {
  return {
    '--one-pager-light-surface': theme.background,
    '--one-pager-dark-surface': theme.text,
  }
}

function projectAccent(
  fill600: string,
  hover800: string,
  ink = '#ffffff',
): ProjectAccentStyle {
  return {
    '--portfolio-accent': fill600,
    '--portfolio-accent-decoration': fill600,
    '--portfolio-accent-hover': hover800,
    '--portfolio-on-accent': ink,
    '--portfolio-on-accent-hover': '#ffffff',
  }
}

// Each accent is an sRGB pixel from the first card image. Video cards use their
// poster and comparisons use the redesigned image. The remaining stops are
// authored tints and shades so GSAP can interpolate concrete colours on scroll.
export const onePagerThemes = {
  'loopio': {
    background: '#e6f7f6',
    text: '#001b19',
    muted: '#28716c',
    tint100: '#c7eeec',
    accentStyle: projectAccent('#00b3a7', '#006b64', '#0c0a09'), // Teal header stripe
    viewerAccentStyle: projectAccent('#007f77', '#006b64'),
  },
  'freshbooks': {
    background: '#e7f1fc',
    text: '#021221',
    muted: '#3d6996',
    tint100: '#cae1f8',
    accentStyle: projectAccent('#0f75dd', '#094685'), // Blue navigation rail
  },
  'cycles-dot-money': {
    background: '#eeeeef',
    text: '#0d0d0e',
    muted: '#65666a',
    accentStyle: projectAccent('#56585e', '#343538'), // Graphite wireframe globe
  },
  'informal-systems': {
    background: '#e7eaf1',
    text: '#020611',
    muted: '#4b63a7',
    accentStyle: projectAccent('#0d2871', '#081844'), // Navy call-to-action
  },
  'age-dot-fund': {
    background: '#ebf6ee',
    text: '#08180c',
    muted: '#437050',
    accentStyle: projectAccent('#33a051', '#1f6031', '#0c0a09'), // Green hero background
  },
  'aarons-toolbox': {
    background: '#f6f0ff',
    text: '#191026',
    muted: '#7b4dc0',
    accentStyle: projectAccent('#a569ff', '#633f99', '#0c0a09'), // Lavender Selection Saver artwork
  },
  'nextphrase-dot-app': {
    background: '#fbe6e9',
    text: '#200006',
    muted: '#b03e53',
    accentStyle: projectAccent('#d20027', '#7e0017'), // Red start-game button
  },
  'radio-app': {
    background: '#faf6f0',
    text: '#1e1910',
    muted: '#726549',
    accentStyle: projectAccent('#c8a96a', '#786540', '#0c0a09'), // Brass tuning dial
  },
  'gift-exchanges': {
    background: '#ecf1ed',
    text: '#0a110b',
    muted: '#566c59',
    accentStyle: projectAccent('#446e4b', '#29422d'), // Evergreen branches
  },
} satisfies Record<
  string,
  OnePagerTheme & {
    accentStyle: ProjectAccentStyle
    viewerAccentStyle?: ProjectAccentStyle
  }
>

export function onePagerTheme(projectId: string): OnePagerTheme {
  return (
    onePagerThemes[projectId as keyof typeof onePagerThemes] ??
    onePagerIntroTheme
  )
}
