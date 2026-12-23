import { afterEach, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { portfolioTokenStyle } from '@/lib/portfolioTokens'
import { createCardStore } from '@/components/one-pager/cardPreferences'
import { canCopyChanges, createPortfolioControls, settingsChanges } from '@/components/one-pager/devPanelFields'
import { createMediaDraftStore } from '@/components/one-pager/mediaDrafts'
import { createPortfolioTuning } from '@/components/one-pager/elementTuning'
import { createNoteDraftStore } from '@/components/one-pager/noteDrafts'
import { onePagerProjects } from '@/components/one-pager/projects'
import { portfolioBreakpoints } from '@/components/one-pager/responsivePreview'

const projects = onePagerProjects(mosaicProjects)
const portrait = '(orientation: portrait)'
const landscape = '(orientation: landscape)'
const mobilePortrait = '(max-width: 42rem) and (orientation: portrait)'
afterEach(() => vi.unstubAllGlobals())

function preview() {
  const saved = new Map<string, string>()
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  }
  const queries = new Map(portfolioBreakpoints.map(({ media }) =>
    [String(media), Object.assign(new EventTarget(), { matches: media === portrait || media === mobilePortrait })] as const))
  const win = Object.assign(new EventTarget(), {
    localStorage: storage, matchMedia: (media: string) => queries.get(media)!,
  })
  vi.stubGlobal('window', win)
  vi.stubGlobal('localStorage', storage)
  const style = new Map<string, string>(Object.entries(portfolioTokenStyle))
  const root = {
    ownerDocument: { defaultView: win },
    style: {
      getPropertyValue: (key: string) => style.get(key) ?? '',
      getPropertyPriority: () => '',
      setProperty: (key: string, value: string) => style.set(key, value),
      removeProperty: (key: string) => style.delete(key),
    },
  } as unknown as HTMLElement
  const cards = createCardStore()
  const media = createMediaDraftStore(projects)
  const notes = createNoteDraftStore(projects, {})
  return {
    cards, media, notes, saved,
    mount: () => createPortfolioControls(root, projects, cards, notes, media, vi.fn()),
    show(layout: 'portrait' | 'landscape' | 'mobile-portrait') {
      const active = layout === 'mobile-portrait' ? [portrait, mobilePortrait] : [layout === 'portrait' ? portrait : landscape]
      for (const [query, entry] of Array.from(queries)) {
        const matches = active.includes(query)
        if (entry.matches === matches) continue
        entry.matches = matches
        entry.dispatchEvent(new Event('change'))
      }
    },
    draft(id: string, kind: string, value: unknown, unit = '', breakpoint = 'mobile-portrait', propertyName?: string) {
      const key = 'portfolio.one-pager.responsive.v1/' + JSON.stringify(['responsive', id, breakpoint])
      saved.set(key, JSON.stringify({ kind, value, unit, propertyName }))
      return () => saved.delete(key)
    },
  }
}

it('resets portfolio stores in place without erasing visitor data or reviving older copy', () => {
  const { cards, media, notes, mount, saved, draft, show } = preview()
  const keep = new Map([
    ['portfolio-theme', 'dark'],
    ['portfolio:grid:visited-projects:v1', '["radio-app"]'],
    ['portfolio.one-pager.merged-copy.2026-12-16', '{"backup":true}'],
    ['unrelated', 'untouched'],
    ['portfolio.one-pager.notes-text.v1/freshbooks/actions/next', '"Old label"'],
  ])
  keep.forEach((value, key) => saved.set(key, value))
  saved.set('portfolio.one-pager.notes-text.v1/intro/headline', '"Old headline"')
  saved.set('portfolio.one-pager.comparison-blurbs.v1', '{}')
  const heroKey = 'portfolio.one-pager.element-tuning.v1/' + JSON.stringify(['target', 'intro.hero', 'base', 'alignment'])
  saved.set(heroKey, JSON.stringify({ value: 'left' }))
  const heights = {
    'tuning:intro.hero:min-height': 25,
    'tuning:intro.hero:max-height': 45,
    'tuning:intro.headline:height': 35,
    'tuning:intro.biography:height': 65,
  }
  for (const [id, value] of Object.entries(heights)) draft(id, 'number', value, 'vh', 'mobile-portrait', id)
  cards.change({ ...cards.getSnapshot(), sectionPadding: 75, projectOrder: { 'product-redesigns': ['loopio', 'freshbooks'] } })
  media.changeSlideOrder('radio-app', ['radio-app-demo', 'radio-app-modern'])
  media.changeOverlayIconTone('radio-app', 'dark')
  notes.change('radio-app/radio-app-modern/markdown', 'Local draft')
  draft('sectionPadding', 'number', 25, 'px', 'landscape')
  const controls = mount()
  const tuning = createPortfolioTuning(projects, undefined, undefined, controls)
  expect(tuning.getChanges().targets?.['intro.hero'].base).toEqual({ alignment: 'left' })
  expect(controls.responsive.getChanges()['mobile-portrait'].values).toEqual(
    Object.fromEntries(Object.entries(heights).map(([id, value]) => [id, value + 'vh'])),
  )
  const fade = controls.design.fields.flatMap(group => group.fields).find(field => field.label === 'Viewer fade')
  if (fade?.kind !== 'number') throw new Error('Missing Design timing')
  fade.set(250)
  expect(controls.design.preview()).toHaveProperty('--portfolio-motion-viewer-fade', '250ms')
  expect(notes.getSnapshot()).toHaveProperty('radio-app/radio-app-modern/markdown', 'Local draft')
  expect(media.getSnapshot()).not.toEqual({})

  controls.responsive.resetAll()
  tuning.resetAll()
  for (const store of controls.reset.stores) store.resetAll()
  show('landscape')
  expect(controls.snapshot()(cards.getSnapshot(), projects).preferences).toEqual(cards.getServerSnapshot())
  expect(controls.design.preview()).toEqual({})
  expect(controls.responsive.getChanges()).toEqual({})
  expect(canCopyChanges({ cards, controls, tuning, changes: {} })).toBe(false)
  expect(notes.getSnapshot()).toEqual({})
  expect(media.getSnapshot()).toEqual({})
  expect(createNoteDraftStore(projects, {}).getSnapshot()).toEqual({})
  expect(createMediaDraftStore(projects).getSnapshot()).toEqual({})
  expect(createCardStore().getSnapshot()).toEqual(cards.getServerSnapshot())
  // The archive and its import receipt survive Reset, while the active override does not.
  const receipt = 'portfolio.one-pager.element-tuning.v1/' + JSON.stringify([
    'button-migration', 'subgroup', 'slides.next.filmstrip', 'viewer/actions/next',
    'portfolio.one-pager.notes-text.v1/viewer/actions/next',
  ])
  expect(saved).toEqual(new Map(keep).set(receipt, '1'))
  tuning.dispose()
  const reopened = createPortfolioTuning(projects, undefined, undefined, controls)
  expect(reopened.getChanges()).toEqual({})
  expect(controls.responsive.getChanges()).toEqual({})
  reopened.dispose()
  controls.dispose()
})

it('keeps host edits available to retry when deletion fails', () => {
  const { cards } = preview()
  cards.change({ ...cards.getSnapshot(), sectionPadding: 75 })
  vi.spyOn(localStorage, 'removeItem').mockImplementationOnce(() => { throw new Error('blocked') })
  expect(() => cards.resetAll()).toThrow('try Reset again')
  expect(cards.getSnapshot().sectionPadding).toBe(75)
  cards.resetAll()
  expect(cards.getSnapshot()).toEqual(cards.getServerSnapshot())
})

it('offers only the three editing scopes and leaves retired drafts untouched and inactive', () => {
  expect(portfolioBreakpoints).toEqual([
    { id: 'portrait', label: 'Portrait', media: portrait },
    { id: 'landscape', label: 'Landscape', media: landscape },
    { id: 'mobile-portrait', label: 'Portrait mobile', media: mobilePortrait },
  ])
  const { cards, mount, draft, saved, show } = preview()
  for (const id of ['single-line-header', 'desktop', 'stacked', 'compact-viewer', 'mobile', 'compact-header', 'short-landscape'])
    draft('sectionPadding', 'number', 15, 'px', id)
  const original = new Map(saved)
  const controls = mount()
  for (const layout of ['mobile-portrait', 'portrait', 'landscape'] as const) {
    show(layout)
    expect(controls.snapshot()(cards.getSnapshot(), projects).preferences.sectionPadding).toBe(120)
  }
  expect(controls.responsive.getChanges()).toEqual({})
  expect(canCopyChanges({ cards, controls, changes: {} })).toBe(false)
  controls.dispose()
  expect(saved).toEqual(original)
})

it('switches portrait padding independently of base edits and enables Copy for inactive overrides alone', () => {
  const { cards, mount, draft, show } = preview()
  const remove = draft('sectionPadding', 'number', 40, 'px')
  const controls = mount()
  const padding = () => controls.snapshot()(cards.getSnapshot(), projects).preferences.sectionPadding
  const base = controls.fields.find(field => field.id === 'page-sections')
  if (base?.kind !== 'group' || base.fields[0].kind !== 'number') throw new Error('Missing padding')
  const input = base.fields[0]
  expect(padding()).toBe(40)
  expect(input.get()).toBe(120)
  show('landscape')
  expect(padding()).toBe(120)
  expect(settingsChanges(cards.getSnapshot(), {})).toEqual({})
  expect(canCopyChanges({ cards, controls, changes: {} })).toBe(true)
  expect(controls.responsive.getChanges()).toEqual({
    'mobile-portrait': { media: mobilePortrait, values: { sectionPadding: 40 } },
  })
  show('mobile-portrait')
  input.set(85)
  expect(padding()).toBe(40)
  expect(settingsChanges(createCardStore().getSnapshot(), {})).toEqual({ sectionPadding: 85 })
  show('portrait')
  expect(padding()).toBe(85)
  show('mobile-portrait')
  input.set(120)
  controls.dispose()
  expect(padding()).toBe(120)
  remove()
  const reset = mount()
  expect(canCopyChanges({ cards, controls: reset, changes: {} })).toBe(false)
  expect(reset.snapshot()(cards.getSnapshot(), projects).preferences.sectionPadding).toBe(120)
  reset.dispose()
})

it('restores orientation-specific drafts after rotation and inherits Portrait when the mobile override is removed', () => {
  const { cards, mount, draft, show } = preview()
  draft('sectionPadding', 'number', 80, 'px', 'portrait')
  draft('sectionPadding', 'number', 64, 'px', 'landscape')
  const remove = draft('sectionPadding', 'number', 40, 'px')
  const controls = mount()
  const padding = () => controls.snapshot()(cards.getSnapshot(), projects).preferences.sectionPadding
  expect(padding()).toBe(40)
  show('landscape')
  expect(padding()).toBe(64)
  show('portrait')
  expect(padding()).toBe(80)
  show('mobile-portrait')
  expect(padding()).toBe(40)
  controls.dispose()
  remove()
  const restored = mount()
  expect(restored.snapshot()(cards.getSnapshot(), projects).preferences.sectionPadding).toBe(80)
  expect(restored.responsive.getChanges()).toEqual({
    portrait: { media: portrait, values: { sectionPadding: 80 } },
    landscape: { media: landscape, values: { sectionPadding: 64 } },
  })
  restored.dispose()
})

it('composes nested card, sidebar, palette, icon and cursor previews without changing the saved bases', () => {
  const { cards, media, mount, draft, show } = preview()
  draft('sectionPadding', 'number', 60, 'px', 'portrait')
  draft('sectionPadding', 'number', 40, 'px')
  draft('hoverTravel', 'number', 12, '%', 'portrait')
  draft('redesignHoverAnimation', 'toggle', false)
  draft('elasticSlideGap', 'toggle', false)
  draft('sidebar-branch-opacity', 'number', 0, '%')
  draft('project-freshbooks-colours-base', 'color', '#663399')
  draft('project-freshbooks-colours-text-lightness', 'number', 14, '%')
  draft('project-freshbooks-overlay-icons', 'choice', 'light')
  draft('project-freshbooks-freshbooks-new-invoice-cursor-x', 'number', 35, '%')
  draft('media', 'choice', 'segments')
  draft('dividerHitboxWidth', 'number', 55, 'px')
  const controls = mount()
  const base = cards.getSnapshot()
  const render = () => controls.snapshot()(base, projects)
  const { preferences, projects: displayed } = render()
  expect(preferences).toMatchObject({
    sectionPadding: 40, mode: 'stills', dividerHitboxWidth: 100, elasticSlideGap: false,
    settings: { hoverTravel: 12, redesignHoverAnimation: false }, sidebarBranches: { opacity: 0 },
    projectThemes: { freshbooks: { base: '#663399', text: 14 } },
  })
  const freshbooks = displayed.find(item => item.id === 'freshbooks')!
  expect(freshbooks.overlayIconTone).toBe('light')
  expect(freshbooks.media.find(s => s.id === 'freshbooks-new-invoice')?.comparison?.after.hover?.cursor)
    .toMatchObject({ x: 35, y: 46 })
  expect(controls.projectFields(freshbooks)).toBe(controls.projectFields({ ...freshbooks }))
  expect(settingsChanges(base, {})).toEqual({})
  expect(media.changes(media.getSnapshot())).toEqual({})
  expect(controls.responsive.getChanges()['mobile-portrait'].values).not.toHaveProperty('media')
  show('portrait')
  expect(render().preferences).toMatchObject({ sectionPadding: 60, settings: { hoverTravel: 12 } })
  expect(render().projects).toBe(projects)
  show('landscape')
  expect(render().preferences).toBe(base)
  controls.dispose()
})

it('keeps the avatar base diameter and responsive overrides independent across layouts', () => {
  const { mount, saved, draft, show } = preview()
  const oldKey = 'portfolio.one-pager.element-tuning.v1/' + JSON.stringify(['target', 'intro.avatar', 'base', 'diameter'])
  saved.set(oldKey, JSON.stringify({ value: 24, unit: 'vmin' }))
  const id = 'design:avatar:field:avatar-diameter'
  const property = '--avatar-diameter'
  draft(id, 'number', 28, 'vmin', 'portrait', property)
  draft(id, 'number', 36, 'vmin', 'mobile-portrait', property)
  const controls = mount()
  const diameter = controls.design.avatarFields[0]
  if (diameter.kind !== 'number') throw new Error('Missing avatar diameter')
  expect(diameter).toMatchObject({ id, label: 'Diameter', unit: 'vmin', min: 1, max: 100, step: 1 })
  expect(diameter.get()).toBe(24)
  expect(saved.has(oldKey)).toBe(false)
  expect(controls.design.preview()[property]).toBe('36vmin')
  show('portrait')
  expect(controls.design.preview()[property]).toBe('28vmin')
  show('landscape')
  expect(controls.design.preview()[property]).toBe('24vmin')
  expect(controls.responsive.getChanges()['mobile-portrait'].values).toEqual({ [property]: '36vmin' })
  expect(controls.design.getChanges()).toEqual({ [property]: '24vmin' })
  controls.responsive.resetAll()
  show('mobile-portrait')
  expect(controls.design.preview()[property]).toBe('24vmin')
  controls.design.resetAll()
  expect(diameter.get()).toBe(20)
  controls.dispose()
})

it('keeps responsive Design previews, base CSS values and exports independent', () => {
  const { mount, draft, show } = preview()
  const property = '--portfolio-motion-viewer-fade'
  draft('design:design-motion:field:portfolio-motion-viewer-fade', 'number', 0, 'ms', 'mobile-portrait', property)
  const controls = mount()
  const design = controls.design
  const fade = design.fields.flatMap(group => group.fields).find(field => field.label === 'Viewer fade')
  if (fade?.kind !== 'number') throw new Error('Missing Design timing')
  expect(design.getChanges()).toEqual({})
  expect(design.preview()[property]).toBe('0ms')
  fade.set(250)
  expect(design.preview()[property]).toBe('0ms')
  expect(design.getChanges()).toEqual({ [property]: '250ms' })
  expect(controls.responsive.getChanges()['mobile-portrait'].values).toEqual({ [property]: '0ms' })
  show('portrait')
  expect(design.preview()[property]).toBe('250ms')
  show('mobile-portrait')
  controls.dispose()
  expect(design.preview()).toEqual({})
})
