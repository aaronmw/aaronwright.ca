import { createPortfolioDesign, designGroups } from '@/components/one-pager/designControls'
import { motionMs, portfolioTokenStyle } from '@/lib/portfolioTokens'
import { afterEach, expect, it, vi } from 'vitest'
import { createResponsiveControls, type Field } from '@aaronmw/dev-panel'
import { portfolioBreakpoints } from '@/components/one-pager/responsivePreview'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DisplayModeScript } from '@/components/DisplayModeScript'
import { createMediaDraftStore } from '@/components/one-pager/mediaDrafts'
import { captionKey, createNoteDraftStore, slideTitleKey } from '@/components/one-pager/noteDrafts'
import { createCardStore } from '@/components/one-pager/cardPreferences'
import { createPortfolioTuning, portfolioTuningOptions } from '@/components/one-pager/elementTuning'
import { onePagerProjects } from '@/components/one-pager/projects'
import { mosaicProjects } from '@/lib/mosaic'
import { actionKey, authoredFace } from '@/components/portfolio/presentation/actionFaces'
import { DevPanel } from '@/components/one-pager/DevPanel'
import { redesignHoverRamp } from '@/components/gallery/settings'
import {
  devPanelFields,
  projectPanelFields,
  settingsChanges,
} from '@/components/one-pager/devPanelFields'
import {
  chooseDisplayMode,
  currentDisplayMode,
  displayModeBootstrap,
  displayModeKey,
  subscribeDisplayMode,
} from '@/lib/displayMode'

afterEach(() => vi.unstubAllGlobals())

it('restores shared viewer button faces from FreshBooks once and preserves existing shared overrides', () => {
  const projects = onePagerProjects(mosaicProjects)
  const key = (id: string) => 'portfolio.one-pager.element-tuning.v1/' + JSON.stringify(['target', id, 'base', 'button-face'])
  const next = authoredFace(true, undefined, 'right')
  const previous = authoredFace(true, 'left')
  const saved = new Map([
    [key('freshbooks/actions/next'), JSON.stringify({ value: next })],
    [key('freshbooks/actions/previous'), JSON.stringify({ value: authoredFace(true) })],
    [key('viewer/actions/previous'), JSON.stringify({ value: previous })],
    [key('freshbooks/actions/close'), JSON.stringify({ value: authoredFace(true) })],
  ])
  vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: {
    getItem: (id: string) => saved.get(id) ?? null,
    setItem: (id: string, raw: string) => saved.set(id, raw),
    removeItem: (id: string) => saved.delete(id),
  } }))
  const tuning = createPortfolioTuning(projects)
  const changes = tuning.getChanges()
  expect(Object.keys(changes.subgroups!).sort()).toEqual(['slides.next.filmstrip', 'slides.previous.filmstrip'])
  expect(Object.keys(changes.roles!)).toEqual(['buttons.close'])
  expect(changes.targets).toBeUndefined()
  tuning.dispose()
  const reopened = createPortfolioTuning(projects)
  expect(reopened.getChanges()).toEqual(changes)
  reopened.resetAll()
  reopened.dispose()
  const reset = createPortfolioTuning(projects)
  expect(reset.getChanges()).toEqual({})
  reset.dispose()
})

function resetFor(fields: readonly Field[], id: string) {
  const action = fields.find(field => field.kind === 'action' && field.resets === id)
  if (action?.kind !== 'action') throw new Error(`Expected a row reset for ${id}`)
  return action
}

it('assigns each editable piece a stable target and both controls from its named style', () => {
  const projects = onePagerProjects(mosaicProjects)
  const { targets, roles } = portfolioTuningOptions(projects, [{ id: 'example/annotation', label: 'Annotation' }])
  const byId = new Map(targets.map(target => [target.id, target]))
  expect(byId.size).toBe(targets.length)
  for (const [id, role] of Object.entries({
    'intro.headline': 'section-headings', 'projects.heading': 'section-headings',
    'page/name': 'identity', 'page/role': 'identity', 'page/email': 'contact-labels',
    'page/viewed': 'badges', 'intro/biography': 'body-copy',
    'projects.loopio.heading': 'project-headings', 'projects.freshbooks.heading': 'project-headings',
    'product-redesigns/category': 'categories', 'loopio/summary': 'summaries',
    'loopio/loopio-comparison/title/before': 'drawer-headings', 'loopio/loopio-comparison/after': 'body-copy',
    'example/annotation/title': 'drawer-headings', 'example/annotation/markdown': 'body-copy',
  })) {
    expect(byId.get(id)?.role).toBe(role)
  }
  for (const role of roles) {
    expect(role.controls.map(control => control.id)).toEqual(expect.arrayContaining(['text-align', 'text-wrap-style']))
    const wrapping = role.controls.find(control => control.id === 'text-wrap-style')
    if (!wrapping || !('choices' in wrapping)) throw new Error('Missing wrapping choices')
    expect(wrapping.choices).toContainEqual({ value: 'nowrap', label: "Don't wrap" })
    const buttons = role.controls.some(control => control.kind === 'button-face')
    expect(wrapping.default === 'nowrap').toBe(buttons || ['contact-labels', 'drawer-headings'].includes(role.id))
  }
})

it('keeps one forward role with independent project, slide and note IDs across reorders', () => {
  const projects = onePagerProjects(mosaicProjects)
  const { targets } = portfolioTuningOptions(projects)
  const changed = portfolioTuningOptions([...projects].reverse().map(project => ({
    ...project, media: [...project.media].reverse(),
  })))
  const ids = (catalog: typeof targets) => catalog
    .filter(target => target.role === 'slides.next')
    .map(target => target.id).sort()
  expect(ids(targets)).toEqual(ids(changed.targets))
  const project = projects.find(item => item.id === 'loopio')!
  const slide = project.media[0].id
  expect(ids(targets)).toEqual(expect.arrayContaining([
    actionKey('next', project.id, slide),
    actionKey('next-detail', project.id, slide + '/before'),
    actionKey('next-detail', project.id, slide + '/after'),
    ...projects.map(item => actionKey('next-project', item.id)),
  ]))
  expect(targets.some(target => target.id.endsWith('/first-project'))).toBe(false)
})

it.each([false, true])('keeps the main panel open for interactions in a sibling tuning popup (viewer=%s)', viewer => {
  const markup = renderToStaticMarkup(createElement(DevPanel, { viewer, cards: createCardStore(), changes: {} }))
  // Native auto popovers light-dismiss when the user clicks the portaled popup.
  expect(markup).toMatch(/<aside\b[^>]*popover="manual"/)
  expect(markup).toMatch(/<aside\b[^>]*class="[^"]*\bdp-panel-host\b/)
  expect(markup).toContain('aria-keyshortcuts="Meta+K"')
})

it('offers the sidebar formatting scope on slide, comparison and annotation bodies only', () => {
  const projects = onePagerProjects(mosaicProjects)
  const annotations = [{ id: 'example/annotation', label: 'Annotation' }]
  const { targets, roles } = portfolioTuningOptions(projects, annotations)
  const subgroup = 'sidebar-section-copy'
  const body = roles.find(role => role.id === 'body-copy')
  expect(body && 'subgroups' in body && body.subgroups).toEqual([
    { id: subgroup, label: 'All sidebar section copy', controlIds: ['text-align', 'text-wrap-style'] },
  ])
  const members = targets.filter(target => 'subgroup' in target && target.subgroup === subgroup)
  const expected = projects.flatMap(project => project.media.flatMap(media => {
    const slide = `${project.id}/${media.id}`
    return media.comparison ? [`${slide}/before`, `${slide}/after`] : [`${slide}/markdown`]
  }))
  expect(members.map(target => target.id).sort()).toEqual([...expected, 'example/annotation/markdown'].sort())
  expect(members.every(target => target.role === 'body-copy')).toBe(true)
})

it('restores hero, avatar, headline and biography settings independently for Copy changes', () => {
  const prefix = 'portfolio.one-pager.element-tuning.v1/'
  const key = (target: string, field: string) => prefix + JSON.stringify(['target', target, 'base', field])
  const fontSize = 'var(--one-pager-section-heading-size)'
  const saved = new Map([
    [key('intro.hero', 'min-height'), JSON.stringify({ value: 67, unit: 'vh' })],
    [key('intro.hero', 'max-height'), JSON.stringify({ value: 80, unit: 'vh' })],
    [key('intro.hero', 'header-entrance-duration'), JSON.stringify({ value: 1.2, unit: 's' })],
    [key('intro.hero', 'hero-text-fade-duration'), JSON.stringify({ value: 0.8, unit: 's' })],
    [key('intro.hero', 'portrait-mask'), JSON.stringify({ value: 'radial-gradient(circle at 70% 30%, black 20%, transparent 90%)' })],
    [key('intro.avatar', 'zoom'), JSON.stringify({ value: 175, unit: '%' })],
    [key('intro.avatar', 'pan-x'), JSON.stringify({ value: 61, unit: '%' })],
    [key('intro.avatar', 'pan-y'), JSON.stringify({ value: 32, unit: '%' })],
    [key('intro.headline', 'font-size'), JSON.stringify({ value: fontSize })],
    [key('intro.headline', 'height'), JSON.stringify({ value: 32, unit: 'vh' })],
    [key('intro.biography', 'height'), JSON.stringify({ value: 75, unit: 'vh' })],
  ])
  vi.stubGlobal('window', Object.assign(new EventTarget(), {
    localStorage: { getItem: (id: string) => saved.get(id) ?? null },
  }))
  const tuning = createPortfolioTuning([])
  for (const id of ['intro.headline', 'intro.biography']) {
    const target = portfolioTuningOptions([]).targets.find(target => target.id === id)
    expect(target?.controls).toContainEqual(expect.objectContaining({
      id: 'height', property: 'min-height', label: 'Minimum height', heightHandle: true,
    }))
  }
  expect(tuning.getChanges()).toEqual({
    targets: { 'intro.hero': { base: {
      'min-height': '67vh',
      'max-height': '80vh',
      'header-entrance-duration': '1.2s',
      'portrait-mask': expect.stringMatching(/^radial-gradient\(circle at 70% 30%,/),
    } }, 'intro.avatar': { base: { zoom: '175%', 'pan-x': '61%', 'pan-y': '32%' } },
    'intro.headline': { base: { 'font-size': fontSize, height: '32vh' } },
    'intro.biography': { base: { height: '75vh' } } },
  })
  tuning.dispose()
})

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
    changes: {},
  }
  const group = devPanelFields(model).find(field => field.id === 'cards')
  if (group?.kind !== 'group') throw new Error('Expected Cards group')
  const restingTilt = group.fields.find(field => field.id === 'dividerRestingTilt')
  if (restingTilt?.kind !== 'number') throw new Error('Expected resting divider tilt control')
  expect(restingTilt.get()).toBe(-10)
  const toggle = group.fields.find(
    field => field.id === 'redesignHoverAnimation',
  )
  if (toggle?.kind !== 'toggle' || !toggle.fields) throw new Error('Expected a hover settings drawer')
  const numbers = toggle.fields.filter(field => field.kind === 'number')
  const ids = numbers.map(field => field.id)
  expect(ids).toEqual(['hoverTravel', 'hoverCycle', 'hoverRamp', 'hoverRampDown', 'hoverTilt'])
  expect(group.fields.some(field => ids.includes(field.id))).toBe(false)
  const [travel, cycle, ramp, rampDown, tilt] = numbers
  if (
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
  expect(values()).toEqual([true, 20, 2, 0.2, 1, 6])
  travel.set(15)
  cycle.set(4)
  tilt.set(0)
  ramp.set(2.5)
  rampDown.set(0)
  toggle.set(false)
  restingTilt.set(-18)
  expect(createCardStore().getSnapshot().settings).toMatchObject({
    redesignHoverAnimation: false,
    dividerRestingTilt: -18,
    hoverTravel: 15,
    hoverCycle: 4,
    hoverTilt: 0,
    hoverRamp: 2.5,
    hoverRampDown: 0,
    dividerFade: 80,
  })
  const viewer = devPanelFields(model).find(field => field.id === 'viewer')
  if (viewer?.kind !== 'group') throw new Error('Expected Viewer section')
  const [duration] = viewer.fields
  if (duration.kind !== 'number') throw new Error('Expected phase duration control')
  duration.set(0)
  resetFor(group.fields, toggle.id).run()
  expect(toggle.get()).toBe(true)
  resetFor(toggle.fields, cycle.id).run()
  expect(createCardStore().getSnapshot().settings).toMatchObject({
    hoverCycle: 2, hoverTravel: 15, dividerRestingTilt: -18,
  })
  group.actions?.find(action => action.id === 'reset-cards')?.run()
  expect(restingTilt.get()).toBe(-10)
  expect(values()).toEqual([true, 20, 2, 0.2, 1, 6])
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

it('restores sidebar branch controls and exports only the values that changed', () => {
  let saved = '{}'
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value },
  })
  const cards = createCardStore()
  const group = devPanelFields({ cards }).find(field => field.id === 'sidebar-branches')
  if (group?.kind !== 'group') throw new Error('Expected sidebar branch controls')
  const [weight, opacity, length, iconGap] = group.fields
  if (weight.kind !== 'number' || opacity.kind !== 'number' || length.kind !== 'number') throw new Error('Expected numeric controls')
  if (iconGap.kind !== 'number') throw new Error('Expected numeric icon gap control')
  expect([weight.get(), opacity.get(), length.get(), iconGap.get()]).toEqual([2, 30, 100, 100])
  weight.set(3)
  opacity.set(0)
  length.set(150)
  iconGap.set(50)
  expect(createCardStore().getSnapshot().sidebarBranches).toEqual({ weight: 3, opacity: 0, length: 150, iconGap: 50 })
  opacity.set(30)
  expect(settingsChanges(cards.getSnapshot(), {})).toEqual({ viewer: { sidebarBranches: { weight: 3, length: 150, iconGap: 50 } } })
})

it('remembers the global slide info alignment and exports the override', () => {
  let saved = '{}'
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value },
  })
  const cards = createCardStore()
  const viewer = devPanelFields({ cards }).find(field => field.id === 'viewer')
  const toggle = viewer?.kind === 'group' && viewer.fields.find(field => field.id === 'elasticSlideGap')
  if (!toggle || toggle.kind !== 'toggle') throw new Error('Expected slide info alignment toggle')
  expect(toggle.get()).toBe(true)
  toggle.set(false)
  expect(settingsChanges(createCardStore().getSnapshot(), {})).toEqual({ viewer: { elasticSlideGap: false } })
  toggle.set(true)
  expect(settingsChanges(createCardStore().getSnapshot(), {})).toEqual({})
})

it.each([0, 0.2, 1, 5])(
  'starts moving left immediately with a %ss ramp and joins the regular sweep by the first turn',
  duration => {
    const cycle = 2
    const ramp = redesignHoverRamp(duration, cycle)
    const offset = parseFloat(ramp.phaseOffset)
    const turns = duration / cycle - offset
    expect(turns).toBeCloseTo(Math.min(0.25, duration / (2 * cycle)))
    if (duration === 0) {
      expect(ramp.easing).toBe('linear')
      return
    }
    const [x1, y1, x2, y2] = ramp.easing.slice(13, -1).split(',').map(Number)
    const speed = (offsetSlope: number) => 1 / cycle - offsetSlope * offset / duration
    expect(speed(y1 / x1)).toBeCloseTo(turns / (2 * duration))
    expect(speed((1 - y2) / (1 - x2))).toBeCloseTo(1 / cycle)
  },
)

it('offers card controls on the homepage and exports changed settings with inline copy', () => {
  const cards = createCardStore()
  const model = { cards, changes: {} }
  const [sections, cardsGroup, viewer, branches] = devPanelFields(model)
  expect([sections.id, cardsGroup.id, viewer.id, branches.id]).toEqual(['page-sections', 'cards', 'viewer', 'sidebar-branches'])
  if (sections.kind !== 'group') throw new Error('Expected Page sections group')
  const [padding] = sections.fields
  if (padding.kind !== 'number') throw new Error('Expected vertical padding control')
  expect(padding.get()).toBe(120)
  padding.set(0)
  expect(settingsChanges(cards.getSnapshot(), {})).toEqual({ sectionPadding: 0 })
  resetFor(sections.fields, padding.id).run()
  if (viewer.kind !== 'group') throw new Error('Expected Viewer section')
  const [duration, hitbox, angle, opening] = viewer.fields
  expect(duration).toMatchObject({ id: 'phaseTransitionSeconds', label: 'Phase transition', unit: 's', min: 0 })
  if (duration.kind !== 'number') throw new Error('Expected phase duration control')
  const exportSettings = (text = {}) =>
    settingsChanges(cards.getSnapshot(), text)
  expect(exportSettings()).toEqual({})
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
  expect(exportSettings(text)).toEqual({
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
  expect(exportSettings()).toEqual({})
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


it('previews, persists, exports and resets the invoice cursor settings by slide ID', () => {
  const key = 'portfolio.one-pager.slide-media.v1/freshbooks/freshbooks-new-invoice/cursorDemo'
  const saved = new Map([[key, JSON.stringify({ x: 46, y: 46, holdSeconds: 1, replaySeconds: 5 })]])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  })
  const project = onePagerProjects(mosaicProjects).find(item => item.id === 'freshbooks')!
  const store = createMediaDraftStore([project])
  const group = projectPanelFields(project, store, createCardStore(), vi.fn())
    .find(field => field.label === 'Cursor demo')
  if (group?.kind !== 'group') throw new Error('Missing cursor controls')
  const fields = group.fields.filter(field => field.kind === 'number')
  expect(fields.map(field => field.get())).toEqual([46, 46, 0, 1, 5])
  expect(fields[2]).toMatchObject({ label: 'Cursor demo delay', min: 0, max: 5, step: 0.1, unit: 's' })
  fields[0].set(35)
  fields[2].set(0.8)
  fields[3].set(1.5)
  const restored = createMediaDraftStore([project])
  const changes = restored.changes(restored.getSnapshot())
  const cursorDemo = { x: 35, y: 46, delaySeconds: 0.8, holdSeconds: 1.5, replaySeconds: 5 }
  expect(changes).toEqual({ projects: { freshbooks: { slides: { 'freshbooks-new-invoice': { cursorDemo } } } } })
  const [list, designSystem, invoice] = restored.apply([project], restored.getSnapshot())[0].media
  expect(list).toBe(project.media[0])
  expect(designSystem.id).toBe('freshbooks-shared-patterns')
  expect(invoice.id).toBe('freshbooks-new-invoice')
  expect(invoice.comparison!.after.hover!.cursor).toEqual(cursorDemo)
  resetFor(group.fields, fields[2].id).run()
  expect(fields.map(field => field.get())).toEqual([35, 46, 1, 1.5, 5])
  for (const field of fields) resetFor(group.fields, field.id).run()
  expect(createMediaDraftStore([project]).getSnapshot()).toEqual({})
})

it('keeps a category’s project order through a rename, reload and independent reset', () => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  })
  vi.stubGlobal('window', new EventTarget())
  const projects = onePagerProjects(mosaicProjects)
  function panel() {
    const cards = createCardStore()
    const notes = createNoteDraftStore(projects, {})
    const order = devPanelFields({ cards, notes }).find(field => field.id === 'project-order')
    if (order?.kind !== 'group') throw new Error('Missing project order')
    const lists = order.fields.filter(field => field.kind === 'sortable-list')
    const changes = () => settingsChanges(cards.getSnapshot(), notes.changes(notes.getSnapshot()))
    return { notes, lists, changes, fields: order.fields }
  }
  const { lists, notes, changes } = panel()
  expect(lists.map(list => list.label)).toEqual(['Product Redesigns', 'Apps & Tools', 'Websites'])
  expect(lists[0].get().map(row => row.title)).toEqual(['FreshBooks', 'Loopio'])
  lists[0].save(['loopio', 'radio-app'])
  lists[0].save(['loopio', 'loopio'])
  expect(changes()).toEqual({})
  lists[0].save(['loopio', 'freshbooks'])
  const key = captionKey('product-redesigns', 'category')
  notes.change(key, 'Client **work**')
  notes.change(captionKey('loopio', 'title'), '**Library**')
  expect(lists[0].get()[0]).toEqual({ id: 'loopio', title: 'Library' })

  const restored = panel()
  const list = restored.lists[0]
  expect(list.id).toBe(lists[0].id)
  expect(list.label).toBe('Client work')
  expect(list.get().map(row => row.id)).toEqual(['loopio', 'freshbooks'])
  expect(restored.changes().groups).toEqual({
    'product-redesigns': { title: 'Client **work**', projectOrder: ['loopio', 'freshbooks'] },
  })
  const target = portfolioTuningOptions(projects, [], undefined, restored.notes.labelSource)
    .targets.find(item => item.id === key)
  expect(target?.label).toBe('Client work')
  resetFor(restored.fields, list.id).run()
  expect(restored.changes().groups).toEqual({ 'product-redesigns': { title: 'Client **work**' } })
  expect(panel().lists[0].get().map(row => row.id)).toEqual(['freshbooks', 'loopio'])
})

it('sorts FreshBooks by ID even when two edited titles match', () => {
  const project = onePagerProjects(mosaicProjects).find(item => item.id === 'freshbooks')!
  const media = createMediaDraftStore([project])
  const copy: Record<string, string> = {}
  const field = projectPanelFields(project, media, createCardStore(), vi.fn(), () => copy)
    .find(field => field.kind === 'sortable-list')
  if (!field) throw new Error('Missing slide order')
  expect(field.draft).toBe(false)
  const ids = project.media.map(slide => slide.id)
  expect(field.get().map(item => item.id)).toEqual(ids)
  expect(field.get().map(item => item.title)).toEqual([
    'Modernizing a Classic', 'The Design System', 'Creating a new Invoice',
    'Creating a new Client', 'Creating a new Expense',
  ])
  copy[slideTitleKey(project.id, ids[2])] = ''
  expect(field.get()[2].title).toBe('Missing field: Title')
  for (const id of ids.slice(0, 2)) copy[slideTitleKey(project.id, id)] = 'Invoices'
  expect(field.get().slice(0, 2).map(item => item.title)).toEqual(['Invoices', 'Invoices'])
  expect(media.changes(media.getSnapshot())).toEqual({})
  const order = [ids[1], ids[0], ...ids.slice(2)]
  field.save(order)
  expect(field.get().map(item => item.id)).toEqual(order)
  expect(media.apply([project], media.getSnapshot())[0].media[0]).toBe(project.media[1])
  field.save(ids)
  expect(media.changes(media.getSnapshot())).toEqual({})
})

it('updates the video editor when repeated moves change the cover in the same popup', () => {
  const project = onePagerProjects(mosaicProjects).find(item => item.id === 'aarons-toolbox')!
  const media = createMediaDraftStore([project])
  const fields = projectPanelFields(project, media, createCardStore(), vi.fn())
  const order = fields.find(field => field.kind === 'sortable-list')
  const video = fields.find(field => field.label === 'Card video')
  if (!order || !video) throw new Error('Missing cover settings')
  const ids = order.get().map(item => item.id)
  expect(video.disabled?.()).toBe(false)
  order.save([...ids.slice(1), ids[0]])
  expect(video.disabled?.()).toBe(true)
  order.save(ids)
  expect(video.disabled?.()).toBe(false)
})

it('shares each project’s settings between its title and section Tune popups and keeps the gear global', () => {
  let saved: string | null = null
  vi.stubGlobal('localStorage', {
    getItem: () => saved, setItem: (_key: string, value: string) => { saved = value },
  })
  const projects = onePagerProjects(mosaicProjects)
  const media = createMediaDraftStore(projects)
  const mount = vi.fn()
  const cards = createCardStore()
  const fields = devPanelFields({ cards })
  expect(fields.map(field => field.id)).toEqual(['page-sections', 'cards', 'viewer', 'sidebar-branches'])
  const { targets } = portfolioTuningOptions(projects, [], {
    projectFields: project => projectPanelFields(project, media, cards, mount),
  })
  expect(targets.some(target => target.id.endsWith('actions/settings'))).toBe(false)
  projects.forEach((project, i) => {
    const section = targets.find(target => target.id === `projects.${project.id}.section`)
    if (!section || !('popupFields' in section) || !section.popupFields) throw new Error('Expected section popup')
    expect(section.label).toBe(`${project.title} section`)
    const heading = targets.find(target => target.id === `projects.${project.id}.heading`)
    if (!heading || !('popupFields' in heading)) throw new Error('Expected title popup')
    expect(heading.role).toBe('project-headings')
    expect(heading.popupFields).toBe(section.popupFields)
    const expected = ['Project colours', 'Media overlay icons', 'Annotations']
    const list = targets.find(target => target.id === `projects.${project.id}.slides`)
    if (project.media.length > 1) {
      expected.push('Slide order')
      expect(list).toMatchObject({ popupFields: [section.popupFields[3]] })
      expect(section.popupFields[3].kind).toBe('sortable-list')
    } else expect(list).toBeUndefined()
    if (project.media.some(slide => slide.video)) expected.push('Card video')
    if (project.id === 'freshbooks') expected.push('Cursor demo')
    expect(section.popupFields.map(field => field.label)).toEqual(expected)
    const colour = section.popupFields[0]
    if (colour.kind !== 'group' || colour.fields[0].kind !== 'color') throw new Error('Expected base colour field')
    const properties = colour.fields.filter(field => field.kind !== 'action')
    expect(properties.map(field => field.label)).toEqual([
      'Base colour', 'Light background', 'Dark background', 'Secondary text',
      project.media.some(media => media.comparison) ? 'Button and image tint' : 'Button tint',
    ])
    const base = colour.fields[0]
    const originalBase = base.get()
    const resetBase = resetFor(colour.fields, base.id)
    expect(resetBase.disabled?.()).toBe(true)
    base.set('#227799')
    expect(base.get()).toBe('#227799')
    expect(resetBase.disabled?.()).toBe(false)
    const tone = properties[1]
    if (tone.kind !== 'pair') throw new Error('Expected lightness and its derived swatch')
    const [lightness, swatch] = tone.fields
    if (lightness.kind !== 'number' || swatch.kind !== 'color') throw new Error('Expected standard number and colour fields')
    const resetTone = resetFor(colour.fields, lightness.id)
    const defaultSwatch = swatch.get()
    lightness.set(0)
    expect([lightness.get(), swatch.get(), swatch.disabled?.()]).toEqual([0, '#000000', true])
    expect(resetTone.disabled?.()).toBe(false)
    resetTone.run()
    expect(swatch.get()).toBe(defaultSwatch)
    expect(resetTone.disabled?.()).toBe(true)
    expect(createCardStore().getSnapshot().projectThemes).toEqual({ [project.id]: { base: '#227799' } })
    lightness.set(0)
    resetBase.run()
    expect(base.get()).toBe(originalBase)
    expect(createCardStore().getSnapshot().projectThemes).toEqual({ [project.id]: { background: 0 } })
    colour.actions?.[0].run()
    expect(createCardStore().getSnapshot().projectThemes).toEqual({})
    expect(colour.actions?.[0].disabled?.()).toBe(true)
    const annotations = section.popupFields[2]
    if (annotations.kind !== 'group' || annotations.fields[0].kind !== 'custom') throw new Error('Expected annotation editor')
    const host = {} as HTMLElement
    const { signal } = new AbortController()
    const context = { surface: 'tune' as const, focusFilter: vi.fn(), createPreviewSlot: vi.fn() }
    annotations.fields[0].mount(host, signal, context)
    expect(mount).toHaveBeenLastCalledWith(project.id, 'annotations', host, signal, context)
    const icons = section.popupFields[1]
    if (icons.kind !== 'choice') throw new Error('Expected project overlay icons')
    const original = projects.map(item => media.overlayIconTone(item.id))
    const next = icons.get() === 'dark' ? 'light' : 'dark'
    icons.set(next)
    expect(projects.map(item => media.overlayIconTone(item.id))).toEqual(original.map((tone, j) => j === i ? next : tone))
  })
})

it('keeps Design controls in sync with shipped CSS and preserves dependent spacing', () => {
  const inputs = designGroups.flatMap(group => group.fields)
  const properties = inputs.map(input => input.property)
  expect(new Set(properties).size).toBe(properties.length)
  expect(properties).toContain('--input-height')
  expect(properties).not.toContain('--portfolio-logo-half')
  expect(portfolioTokenStyle).toMatchObject({
    '--portfolio-logo-half': 'calc(var(--portfolio-logo-size) / 2)',
    '--portfolio-logo-size': 'var(--input-height)',
  })
  const mobileProperties: Record<string, string> = {
    '--input-height': '--portfolio-mobile-input-height',
    '--portfolio-project-gap': '--portfolio-mobile-project-gap',
    '--avatar-diameter': '--portfolio-mobile-avatar-diameter',
  }
  for (const input of inputs) {
    if (input.kind !== 'number') continue
    const base = `${input.default}${input.unit}`
    const mobileProperty = mobileProperties[input.property]
    expect(portfolioTokenStyle).toHaveProperty(
      input.property,
      mobileProperty ? `var(${mobileProperty}, ${base})` : base,
    )
    expect(input.default).toBeGreaterThanOrEqual(input.min)
    expect(input.default).toBeLessThanOrEqual(input.max)
    const steps = (input.default - input.min) / input.step
    expect(steps).toBeCloseTo(Math.round(steps))
  }
})

it('reads a zero-duration preview and falls back to the authored time on reset', () => {
  const getPropertyValue = vi.fn().mockReturnValueOnce('0ms').mockReturnValueOnce('')
  vi.stubGlobal('document', { documentElement: { style: { getPropertyValue } } })
  expect(motionMs('notesFade')).toBe(0)
  expect(getPropertyValue).toHaveBeenCalledWith('--portfolio-motion-notes-fade')
  expect(motionMs('notesFade')).toBe(200)
})

it('mounts the shipped Design catalog and previews a shared timing through reset', () => {
  const style = new Map(Object.entries(portfolioTokenStyle))
  const root = {
    ownerDocument: { defaultView: null },
    style: {
      getPropertyValue: (key: string) => style.get(key) ?? '',
      getPropertyPriority: () => '',
      setProperty: (key: string, value: string) => style.set(key, value),
      removeProperty: (key: string) => style.delete(key),
    },
  } as unknown as HTMLElement
  vi.stubGlobal('document', { documentElement: root })
  const responsive = createResponsiveControls({ storagePrefix: 'test/', breakpoints: portfolioBreakpoints })
  const design = createPortfolioDesign(root, responsive)
  try {
    const fields = devPanelFields({ cards: createCardStore(), design })
    const section = fields.find(field => field.id === 'design')
    if (section?.kind !== 'group') throw new Error('Design section missing')
    const motion = section.fields.find(field => field.label === 'Motion')
    if (motion?.kind !== 'group') throw new Error('Motion group missing')
    const fade = motion.fields.find(field => field.label === 'Notes crossfade')
    if (fade?.kind !== 'number') throw new Error('Notes timing missing')
    const notify = vi.fn()
    design.subscribe(notify)
    expect(design.getChanges()).toEqual({})
    fade.set(375)
    expect(motionMs('notesFade')).toBe(375)
    expect(design.getChanges()).toEqual({ '--portfolio-motion-notes-fade': '375ms' })
    const reset = motion.fields.find(field => field.kind === 'action' && field.resets === fade.id)
    if (reset?.kind !== 'action') throw new Error('Reset missing')
    reset.run()
    expect(design.getChanges()).toEqual({})
    expect(motionMs('notesFade')).toBe(200)
    expect(notify).toHaveBeenCalledTimes(2)
  } finally {
    design.dispose()
    responsive.dispose()
  }
})
