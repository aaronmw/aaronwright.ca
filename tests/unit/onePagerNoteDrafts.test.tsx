import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import { onePagerProjects } from '@/components/one-pager/projects'
import { createNoteDraftStore } from '@/components/one-pager/noteDrafts'
import { InlineNote } from '@/components/one-pager/InlineNote'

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
  const midpoint = store.note(loopio.id, 'loopio-comparison', 'midpoint')
  const text = '## Revised\n\n- **Bold**  \n- [Link](https://example.org)\n'
  expect(ordinary.source).toContain('## Long-term support')
  expect(ordinary.source).not.toContain('&nbsp;')
  expect(ordinary.published).toContain('&nbsp;')
  expect(store.exportChanges(store.getSnapshot())).toBe('')
  store.change(ordinary.key, text)
  store.change(before.key, '')
  store.change(midpoint.key, '  ')
  store.change(midpoint.key, midpoint.source)
  const json = store.exportChanges(store.getSnapshot())
  expect(JSON.parse(json)).toEqual({
    projects: {
      freshbooks: {
        slides: { 'freshbooks-shared-patterns': { markdown: text } },
      },
      loopio: { slides: { 'loopio-comparison': { before: '' } } },
    },
  })
  const restored = create()
  expect(restored.exportChanges(restored.getSnapshot())).toBe(json)
  const editor = restored.comparisonCopy(loopio, restored.getSnapshot())
  expect(editor.comparisonBlurbs!.before).toBe('')
  expect(editor.comparisonBlurbs!.after).toBe(
    store.note(loopio.id, 'loopio-comparison', 'after').source,
  )
  restored.change(ordinary.key, ordinary.source)
  restored.change(before.key, before.source)
  expect(create().getSnapshot()).toEqual({})
})

it('reads older comparison drafts and never resurrects a reverted field', () => {
  const saved = storage()
  saved.set(
    legacyKey,
    JSON.stringify({
      freshbooks: { ...freshbooks.comparisonBlurbs, after: 'Old draft' },
    }),
  )
  const store = create()
  const after = store.note(freshbooks.id, 'freshbooks-comparison', 'after')
  expect(store.getSnapshot()).toEqual({ [after.key]: 'Old draft' })
  store.change(after.key, after.source)
  expect(create().getSnapshot()).toEqual({})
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
  expect(next.exportChanges(next.getSnapshot())).toBe('')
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
  const note = store.note(loopio.id, 'loopio-comparison', 'midpoint')
  store.change(note.key, 'Draft')
  expect(
    JSON.parse(store.exportChanges(store.getSnapshot())).projects.loopio.slides[
      'loopio-comparison'
    ],
  ).toEqual({ midpoint: 'Draft' })
})

it('renders Markdown links beside a keyboard edit button, including an entry point for an empty note', () => {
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
  expect(markup.indexOf('</button>')).toBeLessThan(markup.indexOf('<a '))
  expect(
    renderToStaticMarkup(
      <InlineNote
        {...props}
        preview=""
      />,
    ),
  ).toContain('>Edit Notes</button>')
})
