export type OnePagerTheme = {
  background: string
  text: string
  muted: string
}

export const onePagerIntroTheme: OnePagerTheme = {
  background: '#ffffff',
  text: '#0c0a09',
  muted: '#78716c',
}

// Figma “One-pager · Light themes”. Primary copy is the authored 950 tone
// mixed halfway toward black; keep the fractional RGB channels intact.
export const onePagerThemes = {
  'loopio': { background: '#e7f4f1', text: 'rgb(1 23.5 23)', muted: '#3c776f' },
  'freshbooks': {
    background: '#eaf3fd',
    text: 'rgb(11 18 43)',
    muted: '#4070a1',
  },
  'cycles-dot-money': {
    background: '#eceef3',
    text: 'rgb(1 3 12)',
    muted: '#606b80',
  },
  'informal-systems': {
    background: '#eceffd',
    text: 'rgb(15 13 38.5)',
    muted: '#586ba0',
  },
  'age-dot-fund': {
    background: '#eaf4eb',
    text: 'rgb(1.5 23 10.5)',
    muted: '#4b7859',
  },
  'aarons-toolbox': {
    background: '#f2ecfa',
    text: 'rgb(30 1.5 51)',
    muted: '#7b5d9c',
  },
  'nextphrase-dot-app': {
    background: '#fcecf2',
    text: 'rgb(38.5 1 12)',
    muted: '#a55371',
  },
  'radio-app': {
    background: '#f6f0e4',
    text: 'rgb(33.5 16 2)',
    muted: '#806b40',
  },
  'gift-exchanges': {
    background: '#e9f3ee',
    text: 'rgb(0 22 17)',
    muted: '#4a7562',
  },
} satisfies Record<string, OnePagerTheme>

export function onePagerTheme(projectId: string): OnePagerTheme {
  return (
    onePagerThemes[projectId as keyof typeof onePagerThemes] ??
    onePagerIntroTheme
  )
}
