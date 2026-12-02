import { afterEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DisplayModeScript } from '@/components/DisplayModeScript'
import { createCardStore } from '@/components/one-pager/cardPreferences'
import { redesignHoverRamp } from '@/components/gallery/settings'
import {
  devPanelFields,
  serializeSettingsChanges,
} from '@/components/one-pager/devPanelFields'
import {
  chooseDisplayMode,
  currentDisplayMode,
  displayModeBootstrap,
  displayModeKey,
  subscribeDisplayMode,
} from '@/lib/displayMode'

afterEach(() => vi.unstubAllGlobals())

it('restores hover defaults for older cards and persists a disabled animation with its tuned values', () => {
  let saved = JSON.stringify({
    settings: {
      straight: { dividerFade: 80, hoverCycle: null, hoverTravel: '' },
    },
  })
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  })
  const cards = createCardStore()
  const model = {
    cards,
    changes: '',
  }
  const group = devPanelFields(model).find(field => field.id === 'cards')
  if (group?.kind !== 'group') throw new Error('Expected Cards group')
  const toggle = group.fields.find(
    field => field.id === 'redesignHoverAnimation',
  )
  const travel = group.fields.find(field => field.id === 'hoverTravel')
  const cycle = group.fields.find(field => field.id === 'hoverCycle')
  const ramp = group.fields.find(field => field.id === 'hoverRamp')
  const rampDown = group.fields.find(field => field.id === 'hoverRampDown')
  const tilt = group.fields.find(field => field.id === 'hoverTilt')
  if (
    toggle?.kind !== 'toggle' ||
    travel?.kind !== 'number' ||
    cycle?.kind !== 'number' ||
    ramp?.kind !== 'number' ||
    rampDown?.kind !== 'number' ||
    tilt?.kind !== 'number'
  )
    throw new Error('Expected hover controls')
  const values = () => [
    toggle.get(),
    travel.get(),
    cycle.get(),
    ramp.get(),
    rampDown.get(),
    tilt.get(),
  ]
  expect(cards.getSnapshot().phaseTransitionSeconds).toBe(1)
  expect(values()).toEqual([true, 20, 2, 1, 0.32, 6])
  travel.set(15)
  cycle.set(4)
  tilt.set(0)
  ramp.set(2.5)
  rampDown.set(0)
  toggle.set(false)
  expect(createCardStore().getSnapshot().settings).toMatchObject({
    redesignHoverAnimation: false,
    hoverTravel: 15,
    hoverCycle: 4,
    hoverTilt: 0,
    hoverRamp: 2.5,
    hoverRampDown: 0,
    dividerFade: 80,
  })
  const [duration] = devPanelFields({ ...model, viewer: true })
  if (duration.kind !== 'number') throw new Error('Expected phase duration control')
  duration.set(0)
  group.actions?.find(action => action.id === 'reset-cards')?.run()
  expect(values()).toEqual([true, 20, 2, 1, 0.32, 6])
  expect(createCardStore().getSnapshot().phaseTransitionSeconds).toBe(0)
})

it('restores and bounds the signed viewer angle independently of the card angle', () => {
  let saved = '{}'
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value },
  })
  const store = createCardStore()
  const defaults = store.getSnapshot()
  expect(defaults.dividerAngle).toBe(0)
  for (const [input, expected] of [[-45, -45], [-61, -60], [75, 60], [12.7, 13], [NaN, 0]]) {
    store.change({ ...defaults, dividerAngle: input })
    const restored = createCardStore().getSnapshot()
    expect(restored.dividerAngle).toBe(expected)
    expect(restored.settings.angle).toBe(defaults.settings.angle)
  }
})

it.each([0, 0.2, 1, 5])(
  'joins a %ss ramp to the regular sweep by the first left turn',
  duration => {
    const cycle = 2
    const ramp = redesignHoverRamp(duration, cycle)
    const turns = -parseFloat(ramp.endPhase)
    expect(turns).toBeCloseTo(Math.min(0.25, duration / (2 * cycle)))
    if (duration === 0) return
    const [, , x2, y2] = ramp.easing.slice(13, -1).split(',').map(Number)
    expect(((turns / duration) * (1 - y2)) / (1 - x2)).toBeCloseTo(1 / cycle)
  },
)

it('offers card controls on the homepage and exports changed settings with inline copy', () => {
  const cards = createCardStore()
  const model = { cards, changes: '' }
  expect(devPanelFields(model).map(field => field.id)).toEqual(['cards'])
  const [duration, hitbox, angle, opening] = devPanelFields({ ...model, viewer: true })
  expect(duration).toMatchObject({ id: 'phaseTransitionSeconds', label: 'Phase transition', unit: 's', min: 0 })
  if (duration.kind !== 'number') throw new Error('Expected phase duration control')
  const exportSettings = (text = {}) =>
    serializeSettingsChanges(cards.getSnapshot(), text)
  expect(exportSettings()).toBe('')
  const published = cards.getSnapshot()
  expect(opening).toMatchObject({ id: 'openingRevealSeconds', unit: 's', min: 0, max: 5, step: 0.1 })
  if (opening.kind !== 'number') throw new Error('Expected opening duration control')
  expect(opening.get()).toBe(1)
  opening.set(2.5)
  expect(angle).toMatchObject({ id: 'dividerAngle', label: 'Divider angle', unit: '°', min: -60, max: 60, step: 1 })
  if (angle.kind !== 'number') throw new Error('Expected divider angle control')
  expect(angle.get()).toBe(0)
  angle.set(-45)
  if (hitbox.kind !== 'number') throw new Error('Expected divider grab width control')
  expect(hitbox.get()).toBe(100)
  expect(hitbox.max).toBe(1000)
  hitbox.set(1000)
  expect(hitbox.get()).toBe(1000)
  duration.set(0)
  expect(duration.get()).toBe(0)
  cards.change({
    ...cards.getSnapshot(),
    mode: 'segments',
    settings: {
      ...published.settings,
      hoverTravel: 15,
      hoverCycle: 4,
      hoverTilt: 8,
      hoverRamp: 0,
      hoverRampDown: 0.6,
    },
  })
  const text = {
    intro: { headline: '_Intro_' },
    groups: { websites: { title: 'Web design' } },
    projects: { loopio: { slides: { 'loopio-comparison': { before: '' } } } },
  }
  expect(JSON.parse(exportSettings(text))).toEqual({
    cards: {
      mode: 'segments',
      hoverTravel: 15,
      hoverCycle: 4,
      hoverTilt: 8,
      hoverRamp: 0,
      hoverRampDown: 0.6,
    },
    viewer: { phaseTransitionSeconds: 0, openingRevealSeconds: 2.5, dividerHitboxWidth: 1000, dividerAngle: -45 },
    intro: text.intro,
    groups: text.groups,
    projects: text.projects,
  })
  cards.change(published)
  expect(exportSettings()).toBe('')
})

it('restores saved display choices before paint and handles tab updates and storage failure', () => {
  const bootstrap = createElement(DisplayModeScript)
  expect(renderToStaticMarkup(bootstrap)).toContain(`<script type="text/javascript">${displayModeBootstrap}</script>`)
  const documentElement = { dataset: {} }
  vi.stubGlobal('document', { documentElement })
  vi.stubGlobal('window', new EventTarget())
  expect(renderToStaticMarkup(bootstrap)).toContain('<script type="text/plain">')
  const saved = { getItem: vi.fn(() => 'dark'), setItem: vi.fn() }
  vi.stubGlobal('localStorage', saved)
  Function(displayModeBootstrap)()
  expect(currentDisplayMode()).toBe('dark')
  const notify = vi.fn()
  const unsubscribe = subscribeDisplayMode(notify)
  chooseDisplayMode('light')
  expect(saved.setItem).toHaveBeenCalledWith(displayModeKey, 'light')
  expect(currentDisplayMode()).toBe('light')
  window.dispatchEvent(
    Object.assign(new Event('storage'), { key: null, newValue: null }),
  )
  expect(currentDisplayMode()).toBe('system')
  saved.setItem.mockImplementation(() => {
    throw new Error('Unavailable')
  })
  chooseDisplayMode('dark')
  expect(currentDisplayMode()).toBe('dark')
  expect(notify).toHaveBeenCalledTimes(3)
  unsubscribe()
})
