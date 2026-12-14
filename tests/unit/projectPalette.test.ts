import { afterEach, expect, it, vi } from 'vitest'
import { atLightness, channels, contrastInk, lightness } from '@/lib/accentColors'
import { mosaicProjects } from '@/lib/mosaic'
import { createCardStore } from '@/components/one-pager/cardPreferences'
import { settingsChanges } from '@/components/one-pager/devPanelFields'
import { applyProjectPalette, normalizePalettes, projectPalette, type ProjectId } from '@/components/one-pager/projectPalette'
import { onePagerProjects } from '@/components/one-pager/projects'
import { onePagerThemes } from '@/components/one-pager/themes'

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(channel => channel / 255).map(value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function ratio(a: string, b: string) {
  const pair = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (pair[0] + 0.05) / (pair[1] + 0.05)
}

afterEach(() => vi.unstubAllGlobals())

it.each(Object.keys(onePagerThemes) as ProjectId[])('keeps %s control tints legible across the published palette', id => {
  const { accentStyle, viewerAccentStyle } = projectPalette(id)
  expect(accentStyle['--project-control-hover']).not.toBe(accentStyle['--project-control-fill'])
  for (const state of ['fill', 'hover']) {
    const fill = `--project-control-${state}` as keyof typeof accentStyle
    const ink = (state === 'fill' ? '--project-control-ink' : `${fill}-ink`) as keyof typeof accentStyle
    expect(viewerAccentStyle).toMatchObject({ [fill]: accentStyle[fill], [ink]: accentStyle[ink] })
    expect(ratio(String(accentStyle[fill]), String(accentStyle[ink]))).toBeGreaterThanOrEqual(7)
  }
})

it('uses the same swatches for the project, viewer, comparison and adjusted foregrounds', () => {
  const project = onePagerProjects(mosaicProjects).find(project => project.id === 'loopio')!
  const draft = { base: '#695bc1', text: 12, background: 90, fill: 9 }
  const { colors, viewerAccentStyle } = projectPalette('loopio', draft)
  const preview = applyProjectPalette(project, draft)
  expect(preview.viewerAccentStyle).toMatchObject({
    '--project-control-fill': colors.fill, '--project-control-ink': '#ffffff',
    '--one-pager-light-surface': colors.background, '--one-pager-dark-surface': colors.text,
  })
  expect(preview.accentStyle?.['--portfolio-accent']).toBe(draft.base)
  expect(preview.media[0].comparison?.before.tint).toBe(colors.fill)
  expect(project.media[0].comparison?.before.tint).not.toBe(colors.fill)
  const hover = viewerAccentStyle['--project-control-hover']
  expect(hover).not.toBe(projectPalette('loopio', { ...draft, fill: 80 }).viewerAccentStyle['--project-control-hover'])
  expect(hover).not.toBe(colors.fill)
  for (const key of ['text', 'background', 'fill'] as const) {
    expect(Math.round(lightness(colors[key]))).toBe(draft[key])
  }
  for (let gray = 0; gray <= 255; gray++) {
    const hex = '#' + gray.toString(16).padStart(2, '0').repeat(3)
    expect(ratio(hex, contrastInk(hex))).toBeGreaterThanOrEqual(4.5)
  }
})

it('persists just project overrides, rejects invalid values and resets one project at a time', () => {
  let saved = JSON.stringify({ projectThemes: { loopio: { base: 'invalid', background: null }, missing: { fill: 100 } } })
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_: string, value: string) => { saved = value } })
  const store = createCardStore()
  expect(store.getSnapshot().projectThemes).toEqual({})
  const drafts = { loopio: { base: '#227799', fill: 43 }, freshbooks: { fill: 65 } }
  store.change({ ...store.getSnapshot(), projectThemes: drafts })
  expect(createCardStore().getSnapshot().projectThemes).toEqual(drafts)
  expect(settingsChanges(store.getSnapshot(), {})).toEqual({ projectThemes: drafts })
  const reset = { ...drafts, loopio: { base: '#00b3a7', fill: Math.round(lightness(projectPalette('loopio').colors.fill)) } }
  store.change({ ...store.getSnapshot(), projectThemes: reset })
  expect(createCardStore().getSnapshot().projectThemes).toEqual({ freshbooks: drafts.freshbooks })
  expect(normalizePalettes({ freshbooks: { fill: -20, hover: 200 } })).toEqual({ freshbooks: { fill: 0 } })
})

it('folds older drafts into the shared colours and keeps explicit base and fill choices first', () => {
  const migrated = normalizePalettes({
    loopio: { viewerAccent: 30, accentHover: 95, tint100: 74, hover: 60, selected: 90 },
    freshbooks: { base: '#112233', viewerAccent: 99, fill: 55, tint100: 70, hover: 25 },
    'radio-app': { selected: 12, selectedHover: 25 },
  })
  expect(migrated).toEqual({
    loopio: { base: atLightness('#00b3a7', 40), fill: 74 },
    freshbooks: { base: '#112233', fill: 55 },
  })
  expect(normalizePalettes({ freshbooks: { hover: 65 } })).toEqual({ freshbooks: { fill: 70 } })
  expect(normalizePalettes(migrated)).toEqual(migrated)
})
