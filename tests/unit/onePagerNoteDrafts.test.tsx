import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { mosaicProjects, toMosaicMedia } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import { onePagerProjects } from '@/components/one-pager/projects'
import {
  captionKey,
  createNoteDraftStore,
  introDraftKey,
  slideTitleKey,
} from '@/components/one-pager/noteDrafts'
import { projectSlideTitle } from '@/components/mosaic/projectSlides'
import { introHeadline } from '@/components/one-pager/introCopy'
import { InlineNote, InlineTitleEditor } from '@/components/one-pager/InlineNote'

const projects = onePagerProjects(mosaicProjects)
const descriptions = authoredScreenshotDescriptions()
const create = () => createNoteDraftStore(projects, descriptions)
const legacyKey = 'portfolio.one-pager.comparison-blurbs.v1'
const freshbooks = projects.find(project => project.id === 'freshbooks')!
const loopio = projects.find(project => project.id === 'loopio')!

function storage() {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  vi.stubGlobal('window', new EventTarget())
  return saved
}
afterEach(() => vi.unstubAllGlobals())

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
  expect(ordinary.source).toContain('## Long-term support')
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
  const [comparisonMedia, ordinaryMedia] = project.media
  const slideTitle = slideTitleKey(project.id, ordinaryMedia.id)
  const comparisonTitle = slideTitleKey(project.id, comparisonMedia.id)
  const beforeTitle = slideTitleKey(project.id, comparisonMedia.id, 'before')
  const after = store.note(project.id, 'freshbooks-comparison', 'after')
  expect(projectSlideTitle(project, ordinaryMedia)).toBe('Shared patterns')
  expect(projectSlideTitle(project, comparisonMedia, 'before')).toBe('Classic invoice')
  expect(projectSlideTitle(project, comparisonMedia, 'after')).toBe('After')
  expect(projectSlideTitle(freshbooks, freshbooks.media[1])).toBe('Slide 2')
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
  restored.change(comparisonTitle, 'Slide 2')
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

it('opens the inline title field with the accessible label and existing draft', () => {
  const markup = renderToStaticMarkup(
    <InlineTitleEditor
      label="Edit Slide 1 title"
      value="Design patterns"
      change={() => {}}
      finish={() => {}}
    />,
  )
  expect(markup).toContain('aria-label="Edit Slide 1 title"')
  expect(markup).toContain('value="Design patterns"')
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
  store.change(after.key, after.source)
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
    [freshbooks.media[1].src]: 'New source',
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
  restored.change(category, 'Product redesigns')
  expect(create().getSnapshot()).toEqual({})
})

it('keeps Markdown links interactive and offers keyboard editing even for empty notes', () => {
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
  expect(markup).toContain('aria-keyshortcuts="F2"')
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
