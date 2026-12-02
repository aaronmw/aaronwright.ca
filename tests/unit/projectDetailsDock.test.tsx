import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ProjectDetailsDock } from '@/components/one-pager/ProjectDetailsDock'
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
) {
  return renderToStaticMarkup(
    <ProjectDetailsDock
      viewer={{
        project, index: 0, open: true, origin: null,
        onIndexChange: noop, onRequestClose: noop, onExited: noop,
        ...options,
      }}
      expanded={expanded}
      disabled={false}
      phase={phase}
      toggle={noop}
      selectSlide={noop}
      selectPhase={noop}
    />,
  )
}

function drawerState(html: string, title: string) {
  const button = Array.from(html.matchAll(/<button\b([^>]*)>(?:<span[^>]*>)?([^<]*)/g))
    .find(match => match[2] === title)
  const panelId = button?.[1].match(/aria-controls="([^"]+)"/)?.[1]
  expect(panelId).toBeTruthy()
  const panel = html.match(new RegExp(`<div[^>]*id="${panelId}"[^>]*>`))
  expect(panel).toBeTruthy()
  return {
    expanded: button?.[1].includes('aria-expanded="true"'),
    inert: panel?.[0].includes('inert=""'),
  }
}

it.each(['before', 'after'] as const)(
  'opens the active comparison and its %s notes',
  phase => {
    const html = dock(phase)
    expect(drawerState(html, 'Slide 1')).toEqual({ expanded: true, inert: false })
    expect(drawerState(html, 'Slide 2')).toEqual({ expanded: false, inert: true })
    expect(html).not.toContain('Midpoint')
    for (const label of ['Before', 'After']) {
      const active = phase === label.toLowerCase()
      expect(drawerState(html, label)).toEqual({ expanded: active, inert: !active })
    }
    expect(html).toContain('Product redesigns')
    expect(html).toContain('aria-label="Project details"')
  },
)

it('follows an ordinary slide selection and keeps collapsed dock content inert', () => {
  const html = dock('midpoint', false, { index: 1 })
  expect(drawerState(html, 'Slide 1')).toEqual({ expanded: false, inert: true })
  expect(drawerState(html, 'Slide 2')).toEqual({ expanded: true, inert: false })
  expect(drawerState(html, 'Before')).toEqual({ expanded: false, inert: true })
  expect(html).toContain('aria-label="Show project details"')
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
  expect(html.match(/aria-keyshortcuts="F2"/g)).toHaveLength(
    project.media.length + project.media.filter(media => media.comparison).length * 2,
  )
  expect(html).not.toContain('<input')
  expect(html).not.toContain('Edit title')
  expect(dock('after')).not.toContain('aria-keyshortcuts')
  expect(html).toContain('aria-label="Edit loopio-comparison after"')
})
