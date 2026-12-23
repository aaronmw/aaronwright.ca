import type { MouseEvent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { mosaicProjects, toMosaicMedia } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import { onePagerProjects } from '@/components/one-pager/projects'
import mergedCopyDrafts from '@/components/one-pager/mergedCopyDrafts.json'
import {
  biographyDraftKey,
  captionKey,
  createNoteDraftStore,
  introDraftKey,
  slideTitleKey,
} from '@/components/one-pager/noteDrafts'
import { ActionScope, ActionSlideScope } from '@/components/one-pager/ActionScope'
import { MosaicViewerButton } from '@/components/mosaic/MosaicViewerButton'
import { MosaicProjectLink } from '@/components/mosaic/MosaicProjectLink'
import { nextProjectAction } from '@/components/one-pager/ProjectSlideNote'
import { projectSlideTitle } from '@/components/mosaic/projectSlides'
import { biographySource } from '@/lib/mosaicAboutCopy'
import { pageCopy, pageCopyKey, projectLinkKey, projectLinkTemplate } from '@/components/one-pager/pageCopyFields'
import { introHeadline } from '@/components/one-pager/introCopy'
import { copyCaretAtClick, copyNoWrapRanges } from '@/components/one-pager/copyCaret'
import { InlineActionLabel } from '@/components/one-pager/InlineActionLabel'
import { PageCopyContext, type RenderCopyAction } from '@/components/one-pager/PageCopy'
import { InlineNote, InlineCopyEditor } from '@/components/one-pager/InlineNote'
import { actionKey, authoredFace, finalProjectLabel } from '@/components/portfolio/presentation/actionFaces'
import { createPortfolioTuning, portfolioTuningOptions } from '@/components/one-pager/elementTuning'

const projects = onePagerProjects(mosaicProjects)
const descriptions = authoredScreenshotDescriptions()
const create = () => createNoteDraftStore(projects, descriptions)
const legacyKey = 'portfolio.one-pager.comparison-blurbs.v1'
const freshbooks = projects.find(project => project.id === 'freshbooks')!
const loopio = projects.find(project => project.id === 'loopio')!

function storage() {
  const saved = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  }
  vi.stubGlobal('localStorage', localStorage)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage }))
  return saved
}
afterEach(() => vi.unstubAllGlobals())

it('treats the desktop Radio App copy as authored defaults on both slides', () => {
  const saved = storage()
  const store = create()
  for (const [id, phrase] of [
    ['radio-app-modern', 'surfing the Canadian airwaves'],
    ['radio-app-demo', 'ran out of room around the dial'],
  ]) {
    const note = store.note('radio-app', id, 'markdown')
    expect(note.published).toContain(phrase)
    expect(note.source).toBe(note.published)
    saved.set('portfolio.one-pager.notes-text.v1/' + note.key, JSON.stringify(note.published))
  }
  const restored = create()
  expect(restored.changes(restored.getSnapshot())).toEqual({})
})

it('retires the seven exported drafts once and keeps later edits, including intentional reversions', () => {
  const saved = storage()
  const store = create()
  for (const [key, text] of Object.entries(mergedCopyDrafts)) store.change(key, text)
  expect(store.getSnapshot()).toEqual(mergedCopyDrafts)
  store.change(introDraftKey, 'New headline')
  store.retireMergedDrafts()
  expect(store.changes(store.getSnapshot())).toEqual({ intro: { headline: 'New headline' } })
  expect(JSON.parse(saved.get('portfolio.one-pager.merged-copy.2026-12-16')!)).toEqual(mergedCopyDrafts)
  expect(store.note('radio-app', 'radio-app-modern', 'markdown').published).toContain('transmitter locations')
  expect(projects.find(project => project.id === 'gift-exchanges')?.overlayIconTone).toBe('light')
  const key = 'radio-app/summary'
  store.change(key, mergedCopyDrafts[key])
  const restored = create()
  restored.retireMergedDrafts()
  expect(restored.getSnapshot()[key]).toBe(mergedCopyDrafts[key])
})

it('keeps newer edits to exported fields, including an edit from another tab during restoration', () => {
  const saved = storage()
  const store = create()
  store.change(biographyDraftKey, 'Revised biography')
  store.change('radio-app/summary', mergedCopyDrafts['radio-app/summary'])
  store.change('gift-exchanges/summary', mergedCopyDrafts['gift-exchanges/summary'])
  saved.set('portfolio.one-pager.notes-text.v1/radio-app/summary', JSON.stringify('New radio copy'))
  store.retireMergedDrafts()
  expect(create().getSnapshot()).toEqual({
    [biographyDraftKey]: 'Revised biography',
    'radio-app/summary': 'New radio copy',
  })
})

it('moves old shared labels once and keeps subsequent edits in tuning only', () => {
  const saved = storage()
  const prefix = 'portfolio.one-pager.notes-text.v1/'
  saved.set(prefix + 'freshbooks/actions/next', '"Next"')
  saved.set(prefix + 'freshbooks/actions/previous', '"Back"')
  saved.set(prefix + 'viewer/actions/previous', 'null')
  saved.set(prefix + 'freshbooks/actions/close', '"Close this Project"')
  const notes = create()
  const tuning = createPortfolioTuning(projects)
  const next = actionKey('next', loopio.id, loopio.media[0].id)
  expect(tuning.buttonLabel(next).getText()).toBe('Next')
  expect(tuning.buttonLabel(actionKey('previous', loopio.id, loopio.media[1].id)).getText()).toBe('Previous Slide')
  expect(tuning.buttonLabel(actionKey('close', freshbooks.id)).getText()).toBe('Close this Project')
  expect(tuning.buttonLabel(actionKey('close', loopio.id))).not.toBe(tuning.buttonLabel(actionKey('close', freshbooks.id)))
  expect(Object.keys(tuning.getChanges().subgroups!)).toEqual(['slides.next.filmstrip'])
  expect(notes.changes(notes.getSnapshot())).toEqual({})
  expect(tuning.getChanges().targets).toBeUndefined()
  tuning.resetAll()
  tuning.dispose()
  const reopened = createPortfolioTuning(projects)
  expect(reopened.getChanges()).toEqual({})
  expect(reopened.buttonLabel(next).getSource()).toBe('Next Slide')
  reopened.dispose()
})

it('keeps a pinned final edit with the last position and the actual project action with its project', () => {
  storage()
  const tuning = createPortfolioTuning(projects)
  const age = tuning.buttonLabel(actionKey('next-project', 'age-dot-fund'))
  const second = tuning.buttonLabel(actionKey('next-project', 'loopio'))
  const arrow = tuning.buttonLabel(actionKey('next', 'loopio', loopio.media[0].id))
  expect(age.getText()).toBe('Back to First Project')
  expect(second.getText()).toBe('Next Project')
  expect(arrow.getText()).toBe('Next Slide')
  const session = age.beginEdit()
  expect(session.source).toBe('Back to First Project')
  const reordered = [...projects.filter(project => project.id !== 'loopio'), loopio]
  tuning.updateProjects(reordered)
  session.change('Start over')
  expect(second.getText()).toBe('Start over')
  expect(age.getText()).toBe('Next Project')
  expect(tuning.getChanges()).toEqual({
    targets: { [finalProjectLabel.id]: { base: { 'button-label': 'Start over' } } },
  })
  const cancel = second.beginEdit()
  cancel.cancel()
  expect(second.getText()).toBe('Start over')
  tuning.updateProjects(projects)
  expect(age.getText()).toBe('Start over')
  expect(second.getText()).toBe('Next Project')
  tuning.resetAll()
  expect(age.getText()).toBe(finalProjectLabel.default)
  tuning.dispose()
})

it('renders current labels through the same IDs used by Tune, including the final destination', () => {
  const saved = storage()
  const age = projects.find(project => project.id === 'age-dot-fund')!
  saved.set('portfolio.one-pager.notes-text.v1/age-dot-fund/actions/first-project', '"Start over"')
  const tuning = createPortfolioTuning(projects)
  const select = vi.fn()
  const render = (order: typeof projects) => {
    const last = order.at(-1)!
    const action = nextProjectAction({
      project: last, projectNavigation: { projects: order, select }, open: true,
      index: 0, origin: null, onIndexChange: vi.fn(), onRequestClose: vi.fn(), onExited: vi.fn(),
    }, false)!
    const html = renderToStaticMarkup(
      <PageCopyContext.Provider value={{
        text: (field, render) => render(pageCopy[field]),
        action: (id, _source, _label, render) => render(tuning.buttonLabel(id).getText()),
      }}>
        <ActionScope.Provider value={last.id}>{action}</ActionScope.Provider>
        <ActionScope.Provider value={loopio.id}>
          <ActionSlideScope.Provider value={loopio.media[0].id}>
            <MosaicViewerButton action="next" />
          </ActionSlideScope.Provider>
        </ActionScope.Provider>
        <MosaicProjectLink projectId={age.id} title={age.title} href={age.url!} />
      </PageCopyContext.Provider>,
    )
    expect(html).toContain('>Start over<')
    expect(html).toContain('aria-label="Next Slide"')
    expect(html).toMatch(/role="tooltip">Next Slide</)
    expect(html).toContain('>Visit AGE.fund<')
    expect(html).toContain('href="https://age.fund"')
    action.props.onClick({ detail: 0 })
    expect(select).toHaveBeenLastCalledWith(order[0], expect.objectContaining({ mediaId: order[0].media[0].id }), true)
  }
  render(projects)
  const reversed = [...projects].reverse()
  tuning.updateProjects(reversed)
  render(reversed)
  expect(tuning.buttonLabel(actionKey('next-project', age.id)).getText()).toBe('Next Project')
  tuning.dispose()
})

it('shows a missing title after a sort without writing the placeholder into the editor or changes', () => {
  storage()
  const [first, second, ...rest] = freshbooks.media
  const ordered = { ...freshbooks, media: [{ ...second, title: undefined }, first, ...rest] }
  const store = createNoteDraftStore([ordered], descriptions)
  const { targets } = portfolioTuningOptions([ordered], [], undefined, store.labelSource)
  const key = slideTitleKey(freshbooks.id, second.id)
  const face = targets.find(target => target.id === key)?.controls?.find(control => control.kind === 'button-face')
  if (face?.kind !== 'button-face' || !face.labelSource) throw new Error('Missing title editor')
  expect(targets.find(target => target.id === key)?.label).toBe('FreshBooks · Missing field: Title')
  expect(face.labelSource.getSource()).toBe('')
  face.labelSource.change('Invoice')
  expect(store.getSnapshot()[key]).toBe('Invoice')
  expect(targets.find(target => target.id === key)?.label).toBe('FreshBooks · Invoice')
  face.labelSource.change('')
  expect(store.changes(store.getSnapshot())).toEqual({})
})

it('round-trips exact text across projects and exports only changed slide fields', () => {
  storage()
  const store = create()
  const ordinary = store.note(
    freshbooks.id,
    'freshbooks-shared-patterns',
    'markdown',
  )
  const before = store.note(loopio.id, 'loopio-comparison', 'before')
  const after = store.note(loopio.id, 'loopio-comparison', 'after')
  const text = '## Revised\n\n- **Bold**  \n- [Link](https://example.org)\n'
  expect(ordinary.source).toContain('Using Sketch at the time')
  expect(ordinary.source).not.toContain('&nbsp;')
  expect(ordinary.published).toContain('&nbsp;')
  expect(store.changes(store.getSnapshot())).toEqual({})
  store.change(ordinary.key, text)
  store.change(before.key, '')
  store.change(after.key, '  ')
  store.change(after.key, after.source)
  const changes = store.changes(store.getSnapshot())
  expect(changes).toEqual({
    projects: {
      freshbooks: {
        slides: { 'freshbooks-shared-patterns': { markdown: text } },
      },
      loopio: { slides: { 'loopio-comparison': { before: '' } } },
    },
  })
  const restored = create()
  expect(restored.changes(restored.getSnapshot())).toEqual(changes)
  const editor = restored.comparisonCopy(loopio, restored.getSnapshot())
  expect(editor.comparisonBlurbs!.before).toBe('')
  expect(editor.comparisonBlurbs!.after).toBe(
    store.note(loopio.id, 'loopio-comparison', 'after').source,
  )
  restored.change(ordinary.key, ordinary.source)
  restored.change(before.key, before.source)
  expect(create().getSnapshot()).toEqual({})
})

it('restores slide and phase titles by stable ID and exports only changed rows', () => {
  storage()
  const project = {
    ...freshbooks,
    media: freshbooks.media.map(media => ({
      ...media,
      ...(media.comparison
        ? { phaseTitles: { before: 'Classic invoice' } }
        : { title: 'Shared patterns' }),
    })),
  }
  const store = createNoteDraftStore([project], descriptions)
  const [comparisonMedia] = project.media
  const ordinaryMedia = project.media.find(media => media.id === 'freshbooks-shared-patterns')!
  const slideTitle = slideTitleKey(project.id, ordinaryMedia.id)
  const comparisonTitle = slideTitleKey(project.id, comparisonMedia.id)
  const beforeTitle = slideTitleKey(project.id, comparisonMedia.id, 'before')
  const after = store.note(project.id, 'freshbooks-comparison', 'after')
  expect(after.source).not.toContain('&nbsp;')
  expect(after.source).toMatch(/oft overlooked tools\.\n$/)
  expect(projectSlideTitle(ordinaryMedia)).toBe('Shared patterns')
  expect(projectSlideTitle(comparisonMedia, 'before')).toBe('Classic invoice')
  expect(projectSlideTitle(comparisonMedia, 'after')).toBe('After')
  expect(projectSlideTitle(freshbooks.media[1])).toBe('The Design System')
  expect(projectSlideTitle(ordinaryMedia, undefined, '   ')).toBe('Missing field: Title')
  store.change(slideTitle, 'Design patterns')
  store.change(comparisonTitle, 'Invoicing redesign')
  store.change(beforeTitle, 'Earlier design')
  store.change(after.key, 'Comparison note')
  const restored = createNoteDraftStore([{ ...project, media: [...project.media].reverse() }], descriptions)
  expect(restored.changes(restored.getSnapshot())).toEqual({
    projects: {
      freshbooks: {
        slides: {
          'freshbooks-shared-patterns': { title: 'Design patterns' },
          'freshbooks-comparison': {
            title: 'Invoicing redesign',
            after: 'Comparison note',
            phaseTitles: { before: 'Earlier design' },
          },
        },
      },
    },
  })
  restored.change(slideTitle, 'Shared patterns')
  restored.change(comparisonTitle, 'Modernizing a Classic')
  restored.change(beforeTitle, 'Classic invoice')
  restored.change(after.key, after.source)
  expect(restored.changes(restored.getSnapshot())).toEqual({})
})

it('carries an authored screenshot title into viewer media', () => {
  const screenshot = {
    id: 'test', slug: 'test', src: 'test.png', alt: 'Alt text',
    width: 100, height: 100, title: 'Custom slide title',
  }
  expect(toMosaicMedia(screenshot).title).toBe('Custom slide title')
})

it('gives the shared editor an empty text slot with the accessible title label', () => {
  const markup = renderToStaticMarkup(
    <InlineCopyEditor
      label="Edit Slide 1 title"
      source="Design patterns"
      change={() => {}}
      finish={() => {}}
    />,
  )
  expect(markup).toContain('aria-label="Edit Slide 1 title"')
  expect(markup).toMatch(/><\/span>$/)
  expect(markup).toContain('data-inline-copy-editor')
})

it('reads older comparison drafts and never resurrects a reverted field', () => {
  const saved = storage()
  saved.set(
    legacyKey,
    JSON.stringify({
      freshbooks: { ...freshbooks.comparisonBlurbs, after: 'Old draft', midpoint: 'Retired copy' },
    }),
  )
  const store = create()
  const after = store.note(freshbooks.id, 'freshbooks-comparison', 'after')
  expect(store.getSnapshot()).toEqual({ [after.key]: 'Old draft' })
  const invoice = store.note(freshbooks.id, 'freshbooks-new-invoice', 'after')
  expect(invoice.source).toContain('full-fidelity preview')
  store.change(invoice.key, 'New invoice notes')
  store.change(after.key, after.source)
  expect(create().getSnapshot()).toEqual({ [invoice.key]: 'New invoice notes' })
  store.change(invoice.key, invoice.source)
  expect(create().getSnapshot()).toEqual({})
})

it('keeps the existing storage keys and synchronizes drafts without clobbering another tab', () => {
  const saved = storage()
  const prefix = 'portfolio.one-pager.notes-text.v1/'
  const store = create()
  const key = captionKey(loopio.id, 'summary')
  const otherKey = slideTitleKey(freshbooks.id, 'freshbooks-comparison')
  saved.set(prefix + key, JSON.stringify('My saved **copy**'))
  expect(store.getServerSnapshot()).toEqual({})
  expect(store.getSnapshot()[key]).toBe('My saved **copy**')
  const unsubscribe = store.subscribe(vi.fn())
  try {
    saved.set(prefix + otherKey, JSON.stringify('A title from another tab'))
    window.dispatchEvent(Object.assign(new Event('storage'), { key: prefix + otherKey }))
    store.change(key, loopio.summary)
    expect(saved.get(prefix + key)).toBe('null')
    expect(store.getSnapshot()).toEqual({ [otherKey]: 'A title from another tab' })
    expect(create().getSnapshot()).toEqual(store.getSnapshot())
  } finally {
    unsubscribe()
  }
})

it('compares against updated authored content and keeps other slides independent', () => {
  storage()
  const store = create()
  const note = store.note(
    freshbooks.id,
    'freshbooks-shared-patterns',
    'markdown',
  )
  store.change(note.key, 'New source')
  const next = createNoteDraftStore(projects, {
    ...descriptions,
    [note.slideId]: 'New source',
  })
  expect(next.changes(next.getSnapshot())).toEqual({})
  const video = store.note(
    'radio-app',
    projects.find(item => item.id === 'radio-app')!.media[0].id,
    'markdown',
  )
  expect(video.source).toBeTruthy()
  store.change(video.key, 'Video notes')
  expect(store.getSnapshot()).toEqual({
    [note.key]: 'New source',
    [video.key]: 'Video notes',
  })
})

it('keeps unsaved-to-disk changes copyable when browser storage is blocked', () => {
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
  })
  const store = create()
  const note = store.note(loopio.id, 'loopio-comparison', 'before')
  store.change(note.key, 'Draft')
  expect(
    store.changes(store.getSnapshot()).projects?.loopio.slides?.[
      'loopio-comparison'
    ],
  ).toEqual({ before: 'Draft' })
})

it('persists caption Markdown by project and exports a shared category only once', () => {
  storage()
  const store = create()
  const name = captionKey(loopio.id, 'title')
  const description = captionKey(loopio.id, 'summary')
  const category = captionKey('product-redesigns', 'category')
  store.change(name, '_Loopio_')
  store.change(description, '')
  store.change(category, 'Product **design**')
  const restored = create()
  expect(restored.changes(restored.getSnapshot())).toEqual({
    projects: { loopio: { title: '_Loopio_', summary: '' } },
    groups: { 'product-redesigns': { title: 'Product **design**' } },
  })
  restored.change(name, loopio.title)
  restored.change(description, loopio.summary)
  restored.change(category, 'Product Redesigns')
  expect(create().getSnapshot()).toEqual({})
})

it('keeps copy previews out of the Tab order while preserving links and the edit shortcut', () => {
  const preview = '**Hello** [World](https://example.org)'
  const props = { label: 'Edit Notes', source: preview, change: () => {} }
  const markup = renderToStaticMarkup(
    <InlineNote
      {...props}
      preview={preview}
    />,
  )
  expect(markup).toContain('<strong>Hello</strong>')
  expect(markup).toContain('href="https://example.org"')
  expect(markup).toMatch(/role="group"[^>]*tabindex="-1"/i)
  const category = renderToStaticMarkup(<InlineNote {...props} inline preview="Apps & Tools" />)
  expect(category).toMatch(/<span[^>]*tabindex="-1"/i)
  expect(markup).toContain('aria-keyshortcuts="Meta+E"')
  expect(markup).not.toContain('<button')
  expect(
    renderToStaticMarkup(
      <InlineNote
        {...props}
        preview=""
      />,
    ),
  ).toContain('>Edit Notes</div>')
})

it('combines older headline drafts and exports one Markdown string alongside project Notes', () => {
  const saved = storage()
  const prefix = 'portfolio.one-pager.notes-text.v1/intro/'
  saved.set(prefix + 'headline', JSON.stringify('Design work'))
  saved.set(prefix + 'purpose', JSON.stringify('from idea to launch'))
  const store = create()
  expect(store.changes(store.getSnapshot())).toEqual({
    intro: { headline: 'Design work\n\n_from idea to launch_' },
  })
  store.change(introDraftKey, '')
  const note = store.note(freshbooks.id, 'freshbooks-comparison', 'before')
  store.change(note.key, 'New before note')
  expect(store.changes(store.getSnapshot())).toEqual({
    intro: { headline: '' },
    projects: {
      freshbooks: {
        slides: { 'freshbooks-comparison': { before: 'New before note' } },
      },
    },
  })
  store.change(introDraftKey, introHeadline)
  expect(create().getSnapshot()[introDraftKey]).toBeUndefined()
})

it('keeps ordinary biography edits separate from scoped Visit and contact labels', () => {
  const saved = storage()
  const prefix = 'portfolio.one-pager.notes-text.v1/'
  const ageId = projectLinkKey('age-dot-fund')
  saved.set(prefix + ageId, '"View the fund"')
  saved.set(prefix + pageCopyKey('email'), '"Get in touch"')
  const draft = 'I design **tools** for AI teams.\n\n[Contact](mailto:me@example.org)'
  const store = create()
  expect(biographySource).toContain('**FreshBooks**')
  expect(biographySource).not.toMatch(/<abbr|&nbsp;/)
  store.change(biographyDraftKey, draft)
  const tuning = createPortfolioTuning(projects)
  const age = tuning.buttonLabel(ageId)
  const visit = tuning.buttonLabel(projectLinkKey('loopio'))
  expect(visit.getSource()).toBe(projectLinkTemplate)
  expect(visit.getText()).toBe('Visit Loopio')
  expect(age.getText()).toBe('View the fund')
  const session = visit.beginEdit()
  expect(session.source).toBe('Visit {project}')
  expect(session.scopeLabel).toContain('All Visit buttons')
  expect(session.validate('Explore {missing}')).toContain('{missing}')
  session.change('Explore {missing}')
  expect(visit.getText()).toBe('Visit Loopio')
  session.change('Explore {project}')
  expect(visit.getText()).toBe('Explore Loopio')
  expect(age.getText()).toBe('View the fund')
  age.beginEdit().change('Visit AGE.fund')
  tuning.updateProjects(projects.map(project => project === loopio ? { ...project, title: 'A {project} title' } : project))
  expect(visit.getText()).toBe('Explore A {project} title')
  tuning.dispose()
  const restored = createPortfolioTuning(projects)
  expect(restored.buttonLabel(ageId).getText()).toBe('Visit AGE.fund')
  expect(restored.getChanges()).toEqual({
    roles: { visit: { base: { 'button-label': 'Explore {project}' } } },
    targets: {
      [ageId]: { base: { 'button-label': 'Visit AGE.fund' } },
      'page/email': { base: { 'button-label': 'Get in touch' } },
    },
  })
  expect(store.changes(store.getSnapshot())).toEqual({ intro: { biography: draft } })
  restored.resetAll()
  expect(restored.buttonLabel(ageId).getText()).toBe('Visit AGE.fund')
  expect(restored.buttonLabel('page/email').getText()).toBe(pageCopy.email)
  expect(create().getSnapshot()).toEqual({ [biographyDraftKey]: draft })
  restored.dispose()
})

it('imports only changed Visit properties and keeps wrap styling on its project after a reorder', () => {
  const saved = storage()
  const key = (scope: string, id: string, property = 'button-face') =>
    'portfolio.one-pager.element-tuning.v1/' + JSON.stringify([scope, id, 'base', property])
  const age = projectLinkKey('age-dot-fund')
  const advance = actionKey('next-project', 'age-dot-fund')
  const authored = authoredFace(true, undefined, 'external')
  const globe = { ...authored, right: { ...authored.right!, name: 'globe' } }
  saved.set(key('target', age), JSON.stringify({ authored, value: globe }))
  saved.set(key('target', projectLinkKey('loopio')), JSON.stringify({ value: globe }))
  saved.set(key('role', 'visit', 'right-icon-weight'), JSON.stringify({ value: 'regular' }))
  saved.set(key('target', 'age-dot-fund/actions/first-project'), JSON.stringify({
    value: authoredFace(true, undefined, 'external'),
  }))
  saved.set('portfolio.one-pager.notes-text.v1/age-dot-fund/actions/first-project', '"Start over"')
  const tuning = createPortfolioTuning(projects)
  const expected = {
    roles: { visit: { base: { 'right-icon-weight': 'regular' } } },
    targets: {
      [age]: { base: { 'right-icon-name': 'globe' } },
      [projectLinkKey('loopio')]: { base: { 'right-icon-name': 'globe' } },
      [advance]: { base: { 'right-icon-name': 'arrow-up-right-from-square' } },
      [finalProjectLabel.id]: { base: { 'button-label': 'Start over' } },
    },
  }
  expect(tuning.getChanges()).toEqual(expected)
  const reordered = [...projects].reverse()
  tuning.updateProjects(reordered)
  expect(tuning.buttonLabel(advance).getText()).toBe('Next Project')
  expect(tuning.buttonLabel(actionKey('next-project', reordered.at(-1)!.id)).getText()).toBe('Start over')
  expect(tuning.getChanges()).toEqual(expected)
  tuning.dispose()
  const reopened = createPortfolioTuning(reordered)
  expect(reopened.getChanges()).toEqual(expected)
  reopened.resetAll()
  reopened.dispose()
  expect(JSON.parse(saved.get(key('target', age))!)).toEqual({ authored, value: globe })
  const clean = createPortfolioTuning(projects)
  expect(clean.getChanges()).toEqual({})
  clean.dispose()
})

it('maps the clicked character boundary back into formatted copy and link templates', () => {
  function clickAt(display: string, index: number, source: string, project?: string) {
    const node = { textContent: display, nodeType: 3 }
    const doc = {
      caretPositionFromPoint: () => ({ offsetNode: node, offset: index }),
      createRange: () => ({
        selectNodeContents() {}, setEnd() {}, toString: () => display.slice(0, index),
      }),
    }
    const label = { ownerDocument: doc, textContent: display, contains: () => true }
    return copyCaretAtClick({ currentTarget: {
      ownerDocument: doc, querySelector: () => label, dataset: { copyProject: project },
    } } as unknown as MouseEvent<HTMLElement>, source)
  }
  vi.stubGlobal('Node', { TEXT_NODE: 3 })
  expect(clickAt('Recent Projects', 9, 'Recent Projects')).toBe(9)
  expect(clickAt('Repeat Repeat', 10, '**Repeat** _Repeat_')).toBe(15)
  expect(clickAt('A\nB', 2, 'A\r\n\r\n_B_')).toBe(4)
  expect(clickAt('🧑‍💻 work', 5, '_🧑‍💻 work_')).toBe(6)
  expect(clickAt('Visit Loopio now', 14, 'Visit {project} now', 'Loopio')).toBe(17)
  expect(clickAt('Visit Loopio now', 7, 'Visit {project} now', 'Loopio')).toBe(6)
  expect(clickAt('Visit Loopio now', 11, 'Visit {project} now', 'Loopio')).toBe(15)
})

it('maps display-only nonbreaking word pairs to their raw Markdown offsets', () => {
  const source = '**See** the New FreshBooks.'
  const ranges = copyNoWrapRanges('See the New\u00a0FreshBooks.', source)
  expect(ranges.map(({ start, end }) => source.slice(start, end))).toEqual(['New FreshBooks.'])
  expect(copyNoWrapRanges(source, source)).toEqual([])
})

it('keeps word pairs attached to their own paragraphs in a multiline note', () => {
  const source = 'First context reset.\n\n**Aged** but actually there.\n\nFull reload and context reset.'
  const preview = 'First context\u00a0reset.\nAged but actually\u00a0there.\nFull reload and context\u00a0reset.'
  const pairs = ['context reset.', 'actually there.', 'context reset.']
  expect(copyNoWrapRanges(preview, source)).toEqual(source.split('\n\n').map((paragraph, index) => {
    const end = source.indexOf(paragraph) + paragraph.length
    return { start: end - pairs[index].length, end }
  }))
})

it('follows a single click once and cancels navigation for a double-click on a label', () => {
  vi.useFakeTimers()
  try {
    const click = vi.fn()
    const event = (detail: number, metaKey = false) => ({
      button: 0, detail, metaKey,
      currentTarget: { tagName: 'A', click, dataset: {}, ownerDocument: {}, querySelector: () => null },
      preventDefault: vi.fn(),
    } as unknown as MouseEvent<HTMLAnchorElement>)
    let events!: NonNullable<Parameters<RenderCopyAction>[1]>
    const beginEdit = vi.fn(() => ({ source: 'Email me', validate: () => undefined, change: vi.fn(), cancel: vi.fn(), scopeLabel: 'Email me' }))
    renderToStaticMarkup(
      <InlineActionLabel targetId="page/email" label="Edit Email me label" source={{
        getText: () => 'Email me', getSource: () => 'Email me', getScopeLabel: () => 'Email me', subscribe: () => () => {},
        change: vi.fn(), beginEdit,
      }} render={(label, props) => {
        events = props!
        return <a href="mailto:me@example.org">{label}</a>
      }} />,
    )

    const first = event(1)
    events.onClick!(first)
    expect(first.preventDefault).toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(click).toHaveBeenCalledTimes(1)

    events.onClick!(first)
    const second = event(2)
    events.onMouseDown!(second)
    vi.runAllTimers()
    events.onClick!(second)
    events.onDoubleClick!(second)
    vi.runAllTimers()
    expect(click).toHaveBeenCalledTimes(1)

    for (const native of [event(0), event(1, true)]) {
      events.onClick!(native)
      expect(native.preventDefault).not.toHaveBeenCalled()
    }
    expect(vi.getTimerCount()).toBe(0)
    expect(beginEdit).toHaveBeenCalledTimes(1)
    expect(events['aria-keyshortcuts']).toContain('F2')
    events.onKeyDown!({
      key: 'F2', nativeEvent: {}, preventDefault: vi.fn(), stopPropagation: vi.fn(),
    } as unknown as React.KeyboardEvent<HTMLElement>)
    expect(beginEdit).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})
