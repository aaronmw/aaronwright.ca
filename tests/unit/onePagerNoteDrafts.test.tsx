import type { MouseEvent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { mosaicProjects, toMosaicMedia } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import { onePagerProjects } from '@/components/one-pager/projects'
import {
  biographyDraftKey,
  captionKey,
  createNoteDraftStore,
  introDraftKey,
  slideTitleKey,
} from '@/components/one-pager/noteDrafts'
import { projectSlideTitle } from '@/components/mosaic/projectSlides'
import { biographySource } from '@/lib/mosaicAboutCopy'
import { pageCopy, pageCopyKey, projectLinkKey, projectLinkTemplate } from '@/components/one-pager/pageCopyFields'
import { introHeadline } from '@/components/one-pager/introCopy'
import { copyCaretAtClick, copyNoWrapRanges } from '@/components/one-pager/copyCaret'
import { InlineActionLabel } from '@/components/one-pager/InlineActionLabel'
import type { RenderCopyAction } from '@/components/one-pager/PageCopy'
import { InlineNote, InlineCopyEditor } from '@/components/one-pager/InlineNote'
import { actionKey } from '@/components/portfolio/presentation/actionFaces'
import { portfolioTuningOptions } from '@/components/one-pager/elementTuning'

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

it('shares each viewer arrow label between project editors and the face Label field', () => {
  const saved = storage()
  const prefix = 'portfolio.one-pager.notes-text.v1/'
  saved.set(prefix + 'freshbooks/actions/next', '"Next"')
  saved.set(prefix + 'freshbooks/actions/previous', '"Back"')
  const store = create()
  const next = actionKey('next', loopio.id)
  const previous = actionKey('previous', freshbooks.id)
  expect(next).toBe(actionKey('next', freshbooks.id))
  expect(previous).toBe(actionKey('previous', loopio.id))
  expect(actionKey('next-detail', loopio.id)).toBe('loopio/actions/next-detail')
  const { targets } = portfolioTuningOptions(projects, [], undefined, store.labelSource)
  const arrow = targets.find(target => target.id === next)
  const face = arrow?.controls?.find(control => control.kind === 'button-face')
  if (face?.kind !== 'button-face' || !face.labelSource) throw new Error('Missing editable viewer arrow')
  expect(arrow?.label).toBe('All project viewers · Next slide')
  expect(targets.filter(target => target.id.endsWith('/actions/previous'))).toHaveLength(1)
  expect(targets.filter(target => target.id.endsWith('/actions/next'))).toHaveLength(1)
  expect(face.labelSource.getSource()).toBe('Next')
  store.change(next, 'Continue')
  expect(face.labelSource.getSource()).toBe('Continue')
  face.labelSource.change('Forward')
  expect(create().getSnapshot()).toMatchObject({ [next]: 'Forward', [previous]: 'Back' })
  face.labelSource.change('Next slide')
  const restored = create()
  expect(restored.changes(restored.getSnapshot())).toEqual({ actions: { [previous]: 'Back' } })
})

it('shows a missing title after a sort without writing the placeholder into the editor or changes', () => {
  storage()
  const store = create()
  const [first, second, ...rest] = freshbooks.media
  const ordered = { ...freshbooks, media: [second, first, ...rest] }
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
  const [comparisonMedia] = project.media
  const ordinaryMedia = project.media.find(media => media.id === 'freshbooks-shared-patterns')!
  const slideTitle = slideTitleKey(project.id, ordinaryMedia.id)
  const comparisonTitle = slideTitleKey(project.id, comparisonMedia.id)
  const beforeTitle = slideTitleKey(project.id, comparisonMedia.id, 'before')
  const after = store.note(project.id, 'freshbooks-comparison', 'after')
  expect(projectSlideTitle(ordinaryMedia)).toBe('Shared patterns')
  expect(projectSlideTitle(comparisonMedia, 'before')).toBe('Classic invoice')
  expect(projectSlideTitle(comparisonMedia, 'after')).toBe('After')
  expect(projectSlideTitle(freshbooks.media[1])).toBe('Missing field: Title')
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
  restored.change(comparisonTitle, '')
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
  expect(invoice.source).toBe('')
  store.change(invoice.key, 'New invoice notes')
  store.change(after.key, after.source)
  expect(create().getSnapshot()).toEqual({ [invoice.key]: 'New invoice notes' })
  store.change(invoice.key, '')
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
    [freshbooks.media.find(media => media.id === note.slideId)!.src]: 'New source',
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

it('restores biography Markdown and shared labels and drops each override on reversion', () => {
  storage()
  const draft = 'I design **tools** for AI teams.\n\n[Contact](mailto:me@example.org)'
  const store = create()
  expect(biographySource).toContain('**FreshBooks**')
  expect(biographySource).not.toMatch(/<abbr|&nbsp;/)
  store.change(biographyDraftKey, draft)
  store.change(pageCopyKey('email'), 'Get in touch')
  store.change(projectLinkKey('loopio'), 'Explore {project}')
  const restored = create()
  expect(restored.changes(restored.getSnapshot())).toEqual({
    intro: { biography: draft },
    page: { email: 'Get in touch' },
    projects: { loopio: { linkLabel: 'Explore {project}' } },
  })
  restored.change(biographyDraftKey, biographySource)
  restored.change(pageCopyKey('email'), pageCopy.email)
  restored.change(projectLinkKey('loopio'), projectLinkTemplate)
  expect(create().getSnapshot()).toEqual({})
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
    renderToStaticMarkup(
      <InlineActionLabel targetId="page/email" source="Email me" label="Edit Email me label" value="Email me" change={() => {}} render={(label, props) => {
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
  } finally {
    vi.useRealTimers()
  }
})
