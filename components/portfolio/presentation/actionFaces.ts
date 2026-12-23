import type { ButtonFace, ButtonIcon } from '@aaronmw/dev-panel/element-tuning'

const glyphs = {
  up: 'caret-up',
  down: 'caret-down',
  projects: 'bars',
  left: 'caret-left',
  right: 'caret-right',
  expandNode: 'square-plus',
  collapseNode: 'square-minus',
  leafNode: 'circle',
  close: 'xmark',
  settings: 'gear',
  collapse: 'minus-large',
  notes: 'notes',
  external: 'arrow-up-right-from-square',
  replay: 'arrow-rotate-left',
  play: 'play',
  pause: 'pause',
  circlePause: 'circle-pause',
  circlePlay: 'circle-play',
  system: 'display',
  light: 'sun',
  dark: 'moon',
  resume: 'file-pdf',
  linkedin: 'linkedin',
  figma: 'figma',
  email: 'envelope',
} as const
export type PortfolioIconName = keyof typeof glyphs

export function portfolioGlyph(name: PortfolioIconName): ButtonIcon {
  if (name === 'linkedin' || name === 'figma')
    return { name: glyphs[name], family: 'brands', weight: 'regular' }
  if (name === 'expandNode' || name === 'collapseNode')
    return { name: glyphs[name], family: 'sharp-duotone', weight: 'solid' }
  return {
    name: glyphs[name],
    family: name === 'circlePause' || name === 'circlePlay' ? 'classic' : 'sharp',
    weight: 'solid',
  }
}

export function authoredFace(
  showLabel: boolean,
  left?: PortfolioIconName,
  right?: PortfolioIconName,
): ButtonFace {
  return {
    showLabel,
    left: left ? portfolioGlyph(left) : null,
    right: right ? portfolioGlyph(right) : null,
  }
}

export function drawerFace() {
  return authoredFace(true, 'expandNode')
}

export const contactFaces = {
  resume: authoredFace(false, 'resume'),
  linkedIn: authoredFace(false, 'linkedin'),
  figma: authoredFace(false, 'figma'),
  email: authoredFace(false, 'email'),
}

export const actionDefaults = {
  'mode-system': ['Display mode: system', 'system'],
  'mode-light': ['Display mode: light', 'light'],
  'mode-dark': ['Display mode: dark', 'dark'],
  'choose-system': ['System', 'system'],
  'choose-light': ['Light', 'light'],
  'choose-dark': ['Dark', 'dark'],
  'settings': ['Project development tools', 'settings'],
  'close-image': ['Close fullscreen image', 'close'],
  'browse-projects': ['Browse projects', 'projects'],
  'close-projects': ['Close projects', 'close'],
  'close-details': ['Minimize project details', 'close'],
  'close': ['Close this Project', 'close'],
  'previous': ['Previous Slide', 'left'],
  'next': ['Next Slide', 'right'],
  'previous-detail': ['Previous', 'left'],
  'next-detail': ['Next', 'right'],
  'next-project': ['Next Project', 'right'],
  'play': ['Play video', 'play'],
  'pause': ['Pause video', 'pause'],
  'replay': ['Replay video', 'replay'],
  'minimize': ['Minimize project details', 'collapse'],
  'show-details': ['Show project details', 'notes'],
  'hide-details': ['Hide project details', 'notes'],
  'retry': ['Retry', undefined],
} as const satisfies Record<string, readonly [string, PortfolioIconName | undefined]>
export type ActionId = keyof typeof actionDefaults
export const finalProjectLabel = {
  id: 'slides.next.final',
  default: 'Back to First Project',
  label: 'Final button',
} as const

export function actionFace(action: ActionId) {
  const icon = actionDefaults[action][1]
  if (action === 'next') return {
    ...authoredFace(false, undefined, 'right'),
    hiddenIcons: { left: portfolioGlyph('right') },
  }
  if (action === 'next-detail' || action === 'next-project')
    return authoredFace(true, undefined, icon)
  if (action === 'previous-detail') return authoredFace(true, icon)
  return authoredFace(!icon, icon)
}

// Never put a position or destination in the identity of the invoking button.
export function actionKey(action: ActionId, project?: string, instance?: string) {
  // The previous FreshBooks Close key now supplies the entire role. Use
  // a distinct ID for new per-project edits so reload never promotes them.
  return [project, 'actions', action === 'close' ? 'close-project' : action, instance].filter(Boolean).join('/')
}

export const slideActions = new Set<ActionId>([
  'next', 'previous', 'play', 'pause', 'replay', 'retry', 'close-image',
])
