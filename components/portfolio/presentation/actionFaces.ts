import type { ButtonFace, ButtonIcon } from '@aaronmw/dev-panel/element-tuning'
import type { MosaicProject } from '../../mosaic/types'

const glyphs = {
  up: 'caret-up',
  down: 'caret-down',
  left: 'caret-left',
  right: 'caret-right',
  expandNode: 'square-plus',
  collapseNode: 'square-minus',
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

export const actionDefaults = {
  'mode-system': ['Display mode: system', 'system'],
  'mode-light': ['Display mode: light', 'light'],
  'mode-dark': ['Display mode: dark', 'dark'],
  'choose-system': ['System', 'system'],
  'choose-light': ['Light', 'light'],
  'choose-dark': ['Dark', 'dark'],
  'settings': ['Project development tools', 'settings'],
  'close-image': ['Close fullscreen image', 'close'],
  'close': ['Close viewer', 'close'],
  'previous': ['Previous slide', 'left'],
  'next': ['Next slide', 'right'],
  'next-detail': ['Next Slide', 'right'],
  'back-to-start': ['Back to Start', 'left'],
  'play': ['Play video', 'play'],
  'pause': ['Pause video', 'pause'],
  'replay': ['Replay video', 'replay'],
  'minimize': ['Minimize project details', 'collapse'],
  'show-details': ['Show project details', 'notes'],
  'hide-details': ['Hide project details', 'notes'],
  'retry': ['Retry', undefined],
} as const satisfies Record<string, readonly [string, PortfolioIconName | undefined]>
export type ActionId = keyof typeof actionDefaults
const sharedViewerActions = new Set<ActionId>(['previous', 'next'])

export function actionFace(action: ActionId) {
  const icon = actionDefaults[action][1]
  if (action === 'next-detail') return authoredFace(true, undefined, icon)
  if (action === 'back-to-start') return authoredFace(true, icon)
  return authoredFace(!icon, icon)
}

export function actionKey(action: ActionId, project?: string) {
  if (project && sharedViewerActions.has(action)) return `viewer/actions/${action}`
  return project ? `${project}/actions/${action}` : `actions/${action}`
}

// FreshBooks was the authored source when the two arrows became shared.
export const legacyFreshBooksArrows = (['previous', 'next'] as const).map(action => ({
  previousId: `freshbooks/actions/${action}`,
  sharedId: actionKey(action, 'freshbooks'),
}))

export function actionTargets(projects: MosaicProject[]) {
  const common = [
    'mode-system',
    'mode-light',
    'mode-dark',
    'choose-system',
    'choose-light',
    'choose-dark',
    'settings',
  ] as const
  const catalog = new Map<string, { id: string; source: string; face: ButtonFace; label: string }>()
  function register(actions: readonly ActionId[], project?: MosaicProject) {
    for (const action of actions) {
      const id = actionKey(action, project?.id)
      if (catalog.has(id)) continue
      const audience = project && sharedViewerActions.has(action) ? 'All project viewers' : project?.title ?? 'Homepage'
      const [source] = actionDefaults[action]
      catalog.set(id, {
        id,
        source,
        face: actionFace(action),
        label: audience + ' · ' + source,
      })
    }
  }
  register(common)
  for (const project of projects) {
    register([
      ...common,
      ...(project.media.some(media => !media.video) ? (['close-image'] as const) : []),
      'close',
      'back-to-start',
      ...(project.media.length > 1 || project.media.some(media => media.comparison || media.annotations?.slide?.length)
        ? (['next-detail'] as const) : []),
      ...(project.media.length > 1 ? (['previous', 'next'] as const) : []),
      ...(project.media.some(media => media.video) ? (['play', 'pause', 'replay'] as const) : []),
      ...(project.media.some(media => media.comparison) ? (['retry'] as const) : []),
    ], project)
  }
  return Array.from(catalog.values())
}
