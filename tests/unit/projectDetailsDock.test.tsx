import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ProjectDetailsDock } from '@/components/one-pager/ProjectDetailsDock'
import type { ProjectDetailsSheet } from '@/components/one-pager/ProjectDetailsSheet'
import { ProjectViewerShell } from '@/components/mosaic/ProjectViewerShell'
import { detailReadingOrder, nextReadingStop } from '@/components/one-pager/detailReadingOrder'
import type { MosaicViewerProps } from '@/components/mosaic/useMosaicViewerTransition'
import type { ComparisonState } from '@/components/mosaic/types'
import { galleryProject } from '@/components/gallery/projects'
import { mosaicProjects } from '@/lib/mosaic'

const project = galleryProject(mosaicProjects.find(item => item.id === 'loopio')!)
const noop = () => {}

function dock(
  phase: ComparisonState,
  expanded = true,
  options: Partial<MosaicViewerProps> = {},
  sheet?: ProjectDetailsSheet,
) {
  return renderToStaticMarkup(
    <ProjectDetailsDock
      viewer={{
        project, index: 0, open: true, origin: null,
        onIndexChange: noop, onRequestClose: noop, onExited: noop,
        ...options,
      }}
      expanded={expanded}
      sheet={sheet}
      disabled={false}
      phase={phase}
      selectSlide={noop}
      selectPhase={noop}
    />,
  )
}

it.each([false, true])('exposes the portrait sheet controls when full is %s', full => {
  const html = dock('before', true, {}, { full, setFull: noop, handle: { current: null } })
  const label = full ? 'Collapse project details' : 'Expand project details'
  const handle = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))![0]
  expect(handle).toContain(`aria-expanded="${full}"`)
  const regionId = handle.match(/aria-controls="([^"]+)"/)![1]
  const region = html.match(new RegExp(`<div[^>]*id="${regionId}"[^>]*>`))![0]
  expect(region).toContain('aria-label="Project details"')
  expect(region.includes('inert=""')).toBe(!full)
  const shell = renderToStaticMarkup(<ProjectViewerShell expanded sheetFull={full} details={null}>Media</ProjectViewerShell>)
  expect(shell.match(/<div[^>]*data-project-viewer-stage[^>]*>/)![0].includes('inert=""')).toBe(full)
})

function drawerState(html: string, title: string, caption?: string) {
  const button = Array.from(html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g))
    .find(match => match[2].match(/data-copy-label=""[^>]*>([^<]*)/)?.[1] === title &&
      (!caption || match[2].includes(`>${caption}</small>`)))
  const panelId = button?.[1].match(/aria-controls="([^"]+)"/)?.[1]
  expect(panelId).toBeTruthy()
  const panel = html.match(new RegExp(`<div[^>]*id="${panelId}"[^>]*>`))
  expect(panel).toBeTruthy()
  const expanded = button![1].includes('aria-expanded="true"')
  expect(button![2]).toContain('data-face-slot="left"')
  expect(button![2]).toContain(`fa-square-${expanded ? 'minus' : 'plus'}`)
  return {
    expanded,
    inert: panel?.[0].includes('inert=""'),
  }
}

it('shows the single slide title and notes without a number label or disclosure', () => {
  const cycles = galleryProject(mosaicProjects.find(item => item.id === 'cycles-dot-money')!)
  const html = dock('midpoint', true, { project: cycles })
  expect(html).toMatch(/<h3\b[^>]*><span>Missing field: Title<\/span><\/h3>/)
  expect(html).not.toContain('Slide One')
  expect(html).toContain('The first major challenge')
  expect(html).not.toContain('aria-expanded=')
  expect(html).not.toContain('Back to Start')
  expect(html).not.toContain('Next Slide')
  const stops = detailReadingOrder(cycles.media)
  expect(nextReadingStop(stops, 0)).toEqual({ position: 0, stop: stops[0], restart: true })
})

it('advances from Before to After to slide two, then restores Before', () => {
  const stops = detailReadingOrder(project.media)
  expect(stops.map((_, index) => nextReadingStop(stops, index))).toEqual([
    { position: 1, stop: { slideIndex: 0, scope: 'after' }, restart: false },
    { position: 2, stop: { slideIndex: 1, scope: 'slide' }, restart: false },
    { position: 0, stop: { slideIndex: 0, scope: 'before' }, restart: true },
  ])
  const buttons = Array.from(dock('before').matchAll(/<p\b[^>]*>\s*(<button\b[^>]*>[\s\S]*?<\/button>)\s*<\/p>/g), match => match[1])
  expect(buttons).toHaveLength(3)
  for (const button of buttons.slice(0, 2)) expect(button).toMatch(/Next Slide[\s\S]*data-face-slot="right"[\s\S]*fa-caret-right/)
  expect(buttons[2]).toMatch(/data-face-slot="left"[\s\S]*fa-caret-left[\s\S]*Back to Start/)
})

it('visits parent text and annotations in rendered order across slides and comparison phases', () => {
  const note = (id: string) => ({
    id, title: id, markdown: id, rect: { x: 0, y: 0, width: 1, height: 1 },
  })
  const media = [
    { ...project.media[1], annotations: { slide: [note('First'), note('Second')] } },
    { ...project.media[0], annotations: { slide: [note('Overview')], before: [note('Original')], after: [note('Result')] } },
  ]
  const stops = detailReadingOrder(media)
  expect(stops.map(stop => stop.note?.id ?? stop.scope)).toEqual([
    'slide', 'First', 'Second', 'Overview', 'before', 'Original', 'after', 'Result',
  ])
  expect(nextReadingStop(stops, 2).stop).toEqual({ slideIndex: 1, scope: 'slide', note: media[1].annotations.slide[0] })
  const html = dock('before', true, { project: { ...project, media } })
  expect(Array.from(html.matchAll(/data-reading-heading="(\d+)"/g), match => Number(match[1]))).toEqual(stops.map((_, i) => i))
  expect(html.match(/>Next Slide</g)).toHaveLength(stops.length - 1)
  expect(html.match(/>Back to Start</g)).toHaveLength(1)
  const comparison = detailReadingOrder([media[1]])
  expect(nextReadingStop(comparison, comparison.length - 1).stop).toEqual({ slideIndex: 0, scope: 'before' })
})

it.each(['before', 'after'] as const)(
  'opens the active comparison and its %s notes',
  phase => {
    const html = dock(phase)
    expect(drawerState(html, 'Missing field: Title', 'Slide One')).toEqual({ expanded: true, inert: false })
    expect(drawerState(html, 'Missing field: Title', 'Slide Two')).toEqual({ expanded: false, inert: true })
    const captions = Array.from(html.matchAll(/<small\b[^>]*>([^<]*)<\/small>/g), match => match[1])
    expect(captions).toEqual(['Slide One', 'Before', 'After', 'Slide Two'])
    expect(html).not.toContain('Midpoint')
    for (const label of ['Before', 'After']) {
      const active = phase === label.toLowerCase()
      expect(drawerState(html, label)).toEqual({ expanded: active, inert: !active })
    }
    expect(html).not.toContain('Minimize notes')
    expect(html).toContain('Product redesigns')
    expect(html).toContain('aria-label="Project details"')
  },
)

it('follows an ordinary slide selection and keeps collapsed dock content inert', () => {
  const html = dock('midpoint', false, { index: 1 })
  expect(drawerState(html, 'Missing field: Title', 'Slide One')).toEqual({ expanded: false, inert: true })
  expect(drawerState(html, 'Missing field: Title', 'Slide Two')).toEqual({ expanded: true, inert: false })
  expect(drawerState(html, 'Before')).toEqual({ expanded: false, inert: true })
  expect(html).toMatch(/<aside[^>]*inert=""/)
  expect(html).toMatch(/<div[^>]*aria-label="Project details"[^>]*inert=""/)
})

it('makes every development drawer title editable through its disclosure button', () => {
  const html = dock('after', true, {
    renderDetailIntro: () => ({ title: 'Draft name', category: 'Draft category', summary: 'Draft summary' }),
    renderDetailTitle: (_project, _media, state, fallback) => ({
      title: state === 'after' ? 'Updated title' : fallback,
      editor: () => <input aria-label={`Edit ${fallback} title`} />,
    }),
    renderNote: (_project, media, state) => ({
      markdown: '',
      editor: <textarea aria-label={`Edit ${media.id} ${state}`} />,
    }),
  })
  for (const text of ['Draft name', 'Draft category', 'Draft summary']) expect(html).toContain(text)
  expect(drawerState(html, 'Updated title')).toEqual({ expanded: true, inert: false })
  expect(html.match(/aria-keyshortcuts="Meta\+E"/g)).toHaveLength(
    project.media.length + project.media.filter(media => media.comparison).length * 2,
  )
  expect(html).not.toContain('<input')
  expect(html).not.toContain('Edit title')
  expect(dock('after')).not.toContain('aria-keyshortcuts')
  expect(html).toContain('aria-label="Edit loopio-comparison after"')
})
