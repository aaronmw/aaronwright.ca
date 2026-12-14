import { atLightness, channels, contrastInk, controlStyle, hexColor, lightness, shade } from '@/lib/accentColors'
import type { MosaicProject } from '../mosaic/types'
import { onePagerThemes, projectTheme, surfaceColors } from './themes'

export type ProjectId = keyof typeof onePagerThemes
export const paletteLabels = {
  background: 'Light background', text: 'Dark background', muted: 'Secondary text',
  fill: 'Button tint',
}
export type Tone = keyof typeof paletteLabels
export type PaletteDraft = Partial<Record<Tone, number>> & { base?: string }
export type PaletteDrafts = Partial<Record<ProjectId, PaletteDraft>>
export const toneKeys = Object.keys(paletteLabels) as Tone[]

function percentage(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, Math.round(value)))
    : undefined
}

// Carry an old state-specific adjustment over as a lightness change to its shared colour.
function migrateLightness(value: unknown, oldColor: string, sharedColor: string) {
  const saved = percentage(value)
  if (saved === undefined) return undefined
  return percentage(saved - Math.round(lightness(oldColor)) + Math.round(lightness(sharedColor)))
}

export function normalizePalettes(input: unknown): PaletteDrafts {
  const result: PaletteDrafts = {}
  if (!input || typeof input !== 'object') return result
  for (const [key, raw] of Object.entries(input)) {
    if (!Object.hasOwn(onePagerThemes, key) || !raw || typeof raw !== 'object') continue
    const id = key as ProjectId
    const draft: PaletteDraft = {}
    const theme = onePagerThemes[id]
    const original = theme.accentStyle['--portfolio-accent']
    const oldAccent = migrateLightness(raw.viewerAccent, theme.viewerAccentStyle['--portfolio-accent'], original)
      ?? migrateLightness(raw.accentHover, theme.accentStyle['--portfolio-accent-hover'], original)
    const base = typeof raw.base === 'string' && /^#[\da-f]{6}$/i.test(raw.base)
      ? raw.base.toLowerCase()
      : oldAccent === undefined ? original : atLightness(original, oldAccent)
    if (base !== original) draft.base = base
    const defaults = themeForBase(id, base)
    const fill = percentage(raw.fill) ?? percentage(raw.tint100)
      ?? migrateLightness(raw.hover, shade(base, 66), defaults.fill)
    for (const tone of toneKeys) {
      const value = tone === 'fill' ? fill : percentage(raw[tone])
      if (value !== undefined && value !== Math.round(lightness(defaults[tone]))) draft[tone] = value
    }
    if (Object.keys(draft).length) result[id] = draft
  }
  return result
}

// An sRGB tint or shade scales the distance between colour channels. Retain
// that scale and the authored swatch's neutral component when the base changes.
function rebase(color: string, original: string, base: string) {
  if (base === original) return color
  const source = channels(original)
  const swatch = channels(color)
  const next = channels(base)
  const chroma = Math.max(...source) - Math.min(...source)
  const scale = chroma ? (Math.max(...swatch) - Math.min(...swatch)) / chroma : 1
  return hexColor(swatch.map((channel, i) => channel + (next[i] - source[i]) * scale))
}

function themeForBase(id: ProjectId, base?: string) {
  const theme = onePagerThemes[id]
  const original = theme.accentStyle['--portfolio-accent']
  if (!base || base === original) return theme
  return projectTheme(base, rebase(theme.muted, original, base),
    rebase(theme.viewerAccentStyle['--portfolio-accent'], original, base))
}

export function projectPalette(id: ProjectId, draft: PaletteDraft = {}) {
  const { accentStyle, viewerAccentStyle, ...tones } = themeForBase(id, draft.base)
  const colors = { base: accentStyle['--portfolio-accent'], ...tones }
  for (const key of toneKeys) {
    const target = draft[key]
    const color = colors[key]
    if (target !== undefined) colors[key] = atLightness(color, target)
  }
  const controls = controlStyle(colors.base, colors.fill)
  return {
    colors,
    accentStyle: { ...accentStyle, ...controls },
    viewerAccentStyle: {
      ...viewerAccentStyle, ...controls, ...surfaceColors(colors),
      '--one-pager-light-surface-ink': contrastInk(colors.background),
    },
  }
}

export function applyProjectPalette(project: MosaicProject, draft?: PaletteDraft): MosaicProject {
  if (!Object.hasOwn(onePagerThemes, project.id)) return project
  const { colors, accentStyle, viewerAccentStyle } = projectPalette(project.id as ProjectId, draft)
  const needsTint = project.media.some(media => media.comparison && media.comparison.before.tint !== colors.fill)
  return {
    ...project, accentStyle, viewerAccentStyle,
    media: !needsTint ? project.media : project.media.map(media => {
      const pair = media.comparison
      if (!pair || pair.before.tint === colors.fill) return media
      return { ...media, comparison: { ...pair, before: { ...pair.before, tint: colors.fill } } }
    }),
  }
}
