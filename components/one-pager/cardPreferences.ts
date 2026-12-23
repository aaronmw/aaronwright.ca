import { normalizePalettes, type PaletteDrafts } from './projectPalette'
import { normalizeProjectOrder, type ProjectOrder } from './projects'
import { removeSavedOverrides } from './propertyReset'
import {
  defaultCardSettings,
  defaultPhaseTransitionSeconds,
  defaultOpeningRevealSeconds,
  type GalleryMediaMode,
  type GallerySettings,
} from '../gallery/settings'

import { defaultDividerAngle, defaultDividerHitboxWidth } from '../comparison/types'

const key = 'portfolio.one-pager.v1'
const hoverAnimationFields = [
  {
    key: 'hoverTravel',
    label: 'Travel from centre (±)',
    min: 0,
    max: 50,
    step: 1,
    unit: '%',
  },
  {
    key: 'hoverCycle',
    label: 'Cycle duration',
    min: 0.5,
    max: 10,
    step: 0.1,
    unit: 's',
  },
  {
    key: 'hoverRamp',
    label: 'Ramp-up duration',
    min: 0,
    max: 5,
    step: 0.1,
    unit: 's',
  },
  {
    key: 'hoverRampDown',
    label: 'Ramp-down duration',
    min: 0,
    max: 5,
    step: 0.01,
    unit: 's',
  },
  {
    key: 'hoverTilt',
    label: 'Divider tilt (±)',
    min: 0,
    max: 15,
    step: 1,
    unit: '°',
  },
] as const

export const cardFields = [
  { key: 'angle', label: 'Angle', min: 0, max: 55, step: 1, unit: '°' },
  {
    key: 'thickness',
    label: 'Thickness',
    min: 2,
    max: 24,
    step: 1,
    unit: 'px',
  },
  {
    key: 'dividerFade',
    label: 'Divider fade',
    min: 0,
    max: 200,
    step: 1,
    unit: 'px',
  },
  { key: 'dividerRestingTilt', label: 'Resting divider tilt', min: -60, max: 60, step: 1, unit: '°' },
  { key: 'redesignHoverAnimation', label: 'Redesign hover animation', fields: hoverAnimationFields },
  { key: 'tilt', label: 'Pointer tilt', min: 0, max: 12, step: 1, unit: '°' },
  {
    key: 'hoverScale',
    label: 'Hover scale',
    min: 1,
    max: 1.12,
    step: 0.01,
    unit: '×',
  },
  {
    key: 'inactiveOpacity',
    label: 'Other cards’ opacity',
    min: 0.1,
    max: 1,
    step: 0.02,
  },
] as const

type CardField = (typeof cardFields)[number] | (typeof hoverAnimationFields)[number]
export type NumericCardField = Exclude<CardField, { key: 'redesignHoverAnimation' }>
const storedCardFields = cardFields.flatMap<CardField>(field =>
  'fields' in field ? [field, ...field.fields] : [field],
)

export const phaseTransitionField = {
  id: 'phaseTransitionSeconds',
  label: 'Phase transition',
  min: 0,
  max: 5,
  step: 0.1,
  unit: 's',
} as const

export const openingRevealField = {
  ...phaseTransitionField,
  id: 'openingRevealSeconds',
  label: 'Opening reveal duration',
} as const

export const dividerHitboxField = {
  id: 'dividerHitboxWidth',
  label: 'Divider grab width',
  min: 44,
  max: 1000,
  step: 1,
  unit: 'px',
} as const

export const dividerAngleField = {
  id: 'dividerAngle',
  label: 'Divider angle',
  min: -60,
  max: 60,
  step: 1,
  unit: '°',
} as const

export const sectionPaddingField = {
  id: 'sectionPadding',
  label: 'Vertical padding',
  min: 0,
  max: 240,
  step: 1,
  unit: 'px',
  default: 120,
} as const

export const defaultElasticSlideGap = true

export const sidebarBranchFields = [
  { id: 'weight', label: 'Line weight', min: 1, max: 6, step: 1, unit: 'px', default: 2 },
  { id: 'opacity', label: 'Line opacity', min: 0, max: 100, step: 1, unit: '%', default: 30 },
  { id: 'length', label: 'Horizontal length', min: 0, max: 200, step: 1, unit: '%', default: 100 },
  { id: 'iconGap', label: 'Icon to content gap', min: 0, max: 200, step: 1, unit: '%', default: 100 },
] as const

export type SidebarBranches = Record<(typeof sidebarBranchFields)[number]['id'], number>

function normalizeBranches(input?: Partial<SidebarBranches>): SidebarBranches {
  const branches = {} as SidebarBranches
  for (const field of sidebarBranchFields) {
    const value = input?.[field.id]
    branches[field.id] = typeof value === 'number' && Number.isFinite(value)
      ? Math.max(field.min, Math.min(field.max, Math.round(value)))
      : field.default
  }
  return branches
}

export const defaultSidebarBranches = normalizeBranches()

export type CardPreferences = {
  sectionPadding: number
  projectThemes: PaletteDrafts
  projectOrder: ProjectOrder
  mode: GalleryMediaMode
  settings: GallerySettings
  dividerAngle: number
  dividerHitboxWidth: number
  openingRevealSeconds: number
  phaseTransitionSeconds: number
  elasticSlideGap: boolean
  sidebarBranches: SidebarBranches
}
const defaults: CardPreferences = {
  sectionPadding: sectionPaddingField.default,
  projectThemes: {},
  projectOrder: {},
  elasticSlideGap: defaultElasticSlideGap,
  sidebarBranches: defaultSidebarBranches,
  dividerAngle: defaultDividerAngle,
  dividerHitboxWidth: defaultDividerHitboxWidth,
  mode: 'stills',
  settings: defaultCardSettings,
  openingRevealSeconds: defaultOpeningRevealSeconds,
  phaseTransitionSeconds: defaultPhaseTransitionSeconds,
}

function normalizePreferences(
  mode: unknown,
  input?: Partial<GallerySettings>,
  phaseTransitionSeconds?: unknown,
  dividerHitboxWidth?: unknown,
  dividerAngle?: unknown,
  openingRevealSeconds?: unknown,
  sidebarBranches?: Partial<SidebarBranches>,
  projectThemes?: unknown,
  sectionPadding?: unknown,
  elasticSlideGap?: unknown,
  projectOrder?: unknown,
): CardPreferences {
  const settings = { ...defaultCardSettings }
  for (const field of storedCardFields) {
    const value = input?.[field.key]
    if (field.key === 'redesignHoverAnimation') {
      if (typeof value === 'boolean') settings[field.key] = value
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      settings[field.key] = Math.max(field.min, Math.min(field.max, value))
    }
  }
  return {
    sectionPadding: typeof sectionPadding === 'number' && Number.isFinite(sectionPadding)
      ? Math.max(sectionPaddingField.min, Math.min(sectionPaddingField.max, Math.round(sectionPadding)))
      : sectionPaddingField.default,
    projectThemes: normalizePalettes(projectThemes),
    projectOrder: normalizeProjectOrder(projectOrder),
    elasticSlideGap: typeof elasticSlideGap === 'boolean' ? elasticSlideGap : defaultElasticSlideGap,
    sidebarBranches: normalizeBranches(sidebarBranches),
    mode: mode === 'segments' ? mode : defaults.mode,
    settings,
    dividerAngle:
      typeof dividerAngle === 'number' && Number.isFinite(dividerAngle)
        ? Math.max(dividerAngleField.min, Math.min(dividerAngleField.max, Math.round(dividerAngle)))
        : defaultDividerAngle,
    dividerHitboxWidth:
      typeof dividerHitboxWidth === 'number' && Number.isFinite(dividerHitboxWidth)
        ? Math.max(dividerHitboxField.min, Math.min(dividerHitboxField.max, dividerHitboxWidth))
        : defaultDividerHitboxWidth,
    openingRevealSeconds:
      typeof openingRevealSeconds === 'number' && Number.isFinite(openingRevealSeconds)
        ? Math.max(openingRevealField.min, Math.min(openingRevealField.max, openingRevealSeconds))
        : defaultOpeningRevealSeconds,
    phaseTransitionSeconds:
      typeof phaseTransitionSeconds === 'number' &&
      Number.isFinite(phaseTransitionSeconds)
        ? Math.max(
            phaseTransitionField.min,
            Math.min(phaseTransitionField.max, phaseTransitionSeconds),
          )
        : defaultPhaseTransitionSeconds,
  }
}

export function changedCardSettings({ mode, settings }: CardPreferences) {
  return {
    ...(mode !== defaults.mode && { mode }),
    ...Object.fromEntries(
      storedCardFields
        .filter(({ key }) => settings[key] !== defaultCardSettings[key])
        .map(({ key }) => [key, settings[key]]),
    ),
  }
}

export function createCardStore() {
  let snapshot: CardPreferences | undefined
  const listeners = new Set<() => void>()
  function read(): CardPreferences {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
      return normalizePreferences(
        saved?.mode,
        saved?.settings?.straight,
        saved?.phaseTransitionSeconds,
        saved?.dividerHitboxWidth,
        saved?.dividerAngle,
        saved?.openingRevealSeconds,
        saved?.sidebarBranches,
        saved?.projectThemes,
        saved?.sectionPadding,
        saved?.elasticSlideGap,
        saved?.projectOrder,
      )
    } catch {
      return defaults
    }
  }
  function notify() {
    listeners.forEach(listener => listener())
  }
  function refresh(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return
    snapshot = read()
    notify()
  }
  return {
    getServerSnapshot: () => defaults,
    getSnapshot: () => (snapshot ??= read()),
    resetAll() {
      removeSavedOverrides([key])
      snapshot = defaults
      notify()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      if (listeners.size === 1) window.addEventListener('storage', refresh)
      return () => {
        listeners.delete(listener)
        if (!listeners.size) window.removeEventListener('storage', refresh)
      }
    },
    change(next: CardPreferences) {
      snapshot = normalizePreferences(
        next.mode,
        next.settings,
        next.phaseTransitionSeconds,
        next.dividerHitboxWidth,
        next.dividerAngle,
        next.openingRevealSeconds,
        next.sidebarBranches,
        next.projectThemes,
        next.sectionPadding,
        next.elasticSlideGap,
        next.projectOrder,
      )
      try {
        localStorage.setItem(
          key,
          JSON.stringify({
            mode: snapshot.mode,
            phaseTransitionSeconds: snapshot.phaseTransitionSeconds,
            dividerHitboxWidth: snapshot.dividerHitboxWidth,
            dividerAngle: snapshot.dividerAngle,
            openingRevealSeconds: snapshot.openingRevealSeconds,
            elasticSlideGap: snapshot.elasticSlideGap,
            sidebarBranches: snapshot.sidebarBranches,
            projectThemes: snapshot.projectThemes,
            projectOrder: snapshot.projectOrder,
            sectionPadding: snapshot.sectionPadding,
            settings: { straight: snapshot.settings },
          }),
        )
      } catch {
        /* Continue editing in memory. */
      }
      notify()
    },
  }
}
