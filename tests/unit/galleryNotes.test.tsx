import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
import { galleryNotesPosition } from '@/components/mosaic/notesPresentation'
import { MosaicProjectBlurb } from '@/components/mosaic/MosaicProjectBlurb'
import { GalleryNotesEditor } from '@/components/gallery/GalleryNotesEditor'
import {
  authoredGalleryNotes,
  serializeNotesPositions,
} from '@/components/gallery/notesPositions'
import {
  applyNotesPositions,
  createNotesPositionStore,
  NOTES_DRAFT_KEY,
  readNotesPositions,
} from '@/components/gallery/notesDrafts'

const project = mosaicProjects.find(item => item.id === 'loopio')!
afterEach(() => {
  delete authoredGalleryNotes.projects[project.id]
  vi.unstubAllGlobals()
})

it('normalizes legacy centred Gallery positions while preserving all Work placements', () => {
  expect(galleryNotesPosition()).toEqual({
    vertical: 'bottom',
    horizontal: 'left',
  })
  for (const vertical of ['top', 'bottom'] as const) {
    for (const horizontal of ['left', 'center', 'right'] as const) {
      const original = { ...project, blurbPosition: { vertical, horizontal } }
      const expected = {
        vertical,
        horizontal: horizontal === 'right' ? 'right' : 'left',
      }
      expect(galleryNotesPosition(original.blurbPosition)).toEqual(expected)
      expect(galleryProject(original).blurbPosition).toEqual(expected)
      expect(original.blurbPosition).toEqual({ vertical, horizontal })
      const work = renderToStaticMarkup(
        <MosaicProjectBlurb
          project={original}
          video
          visible
        />,
      )
      const gallery = renderToStaticMarkup(
        <MosaicProjectBlurb
          project={original}
          presentation="gallery"
          video
          visible
        />,
      )
      expect(work).toContain(`data-horizontal="${horizontal}"`)
      expect(work).toContain('data-notes="default"')
      expect(work).not.toContain('tabindex="-1"')
      expect(gallery).toContain(`data-horizontal="${expected.horizontal}"`)
      expect(gallery).toContain(`data-vertical="${vertical}"`)
      expect(gallery).toContain('data-notes="gallery"')
      expect(gallery).toContain('tabindex="-1"')
    }
  }
})

it('uses authored Gallery corners without changing the shared project', () => {
  const original = project.blurbPosition
  authoredGalleryNotes.projects[project.id] = {
    blurbPosition: { vertical: 'top', horizontal: 'right' },
  }
  expect(galleryProject(project).blurbPosition).toEqual({
    vertical: 'top',
    horizontal: 'right',
  })
  expect(project.blurbPosition).toBe(original)
})

it('persists independent project corners and exports the existing project override format', () => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  vi.stubGlobal('window', new EventTarget())
  const store = createNotesPositionStore()
  expect(store.getSnapshot()).toBe(store.getSnapshot())
  const listener = vi.fn()
  const unsubscribe = store.subscribe(listener)
  store.change('loopio', { vertical: 'top', horizontal: 'left' })
  store.change('freshbooks', { vertical: 'bottom', horizontal: 'right' })
  expect(listener).toHaveBeenCalledTimes(2)
  const restored = createNotesPositionStore()
  expect(restored.getSnapshot()).toEqual(store.getSnapshot())
  expect(restored.getServerSnapshot()).toEqual({})
  expect(Array.from(saved.keys())).toEqual([NOTES_DRAFT_KEY])
  const copied = JSON.parse(serializeNotesPositions(store.getSnapshot()))
  expect(copied).toEqual({
    projects: {
      loopio: { blurbPosition: { vertical: 'top', horizontal: 'left' } },
      freshbooks: {
        blurbPosition: { vertical: 'bottom', horizontal: 'right' },
      },
    },
  })
  const adapted = applyNotesPositions([project], store.getSnapshot())[0]
  expect(adapted.blurbPosition).toEqual(copied.projects.loopio.blurbPosition)
  expect(adapted.media).toBe(project.media)
  expect(project.blurbPosition).not.toEqual(adapted.blurbPosition)
  unsubscribe()
  store.change('loopio', { vertical: 'bottom', horizontal: 'left' })
  expect(listener).toHaveBeenCalledTimes(2)
})

it('ignores malformed drafts and remains usable without browser storage', () => {
  for (const invalid of [
    null,
    '{bad',
    '[]',
    'true',
    '{"a":null}',
    '{"a":{"vertical":"top","horizontal":"center"}}',
  ])
    expect(readNotesPositions(invalid)).toEqual({})
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('blocked')
    },
    setItem: () => {
      throw new Error('blocked')
    },
  })
  const store = createNotesPositionStore()
  expect(store.getSnapshot()).toEqual({})
  store.change('loopio', { vertical: 'top', horizontal: 'right' })
  expect(store.getSnapshot()).toEqual({
    loopio: { vertical: 'top', horizontal: 'right' },
  })
})

it('offers four corners and project-specific export through the shared development controls', () => {
  const markup = renderToStaticMarkup(
    <GalleryNotesEditor
      projects={mosaicProjects.map(galleryProject)}
      drafts={{}}
      change={() => {}}
    />,
  )
  expect(markup).toContain('Notes project')
  expect(markup).toContain('Notes corner')
  expect(markup).toContain('Copy Notes positions')
  for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right'])
    expect(markup).toContain(`value="${corner}"`)
  expect(markup).not.toContain('value="center"')
  expect(markup).not.toContain('value="about"')
})
