import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { ProjectTreeDialog } from '@/components/one-pager/ProjectSwitcher'
import { ProjectDetailsDock } from '@/components/one-pager/ProjectDetailsDock'
import { nextProjectAction } from '@/components/one-pager/ProjectSlideNote'
import { sheetAfterDrag, type DetailsLayout, type ProjectDetailsSheet } from '@/components/one-pager/ProjectDetailsSheet'
import { ProjectViewerShell } from '@/components/mosaic/ProjectViewerShell'
import { MosaicViewerLoader } from '@/components/mosaic/MosaicViewerLoader'
import { MosaicViewerToolbar } from '@/components/mosaic/MosaicViewerChrome'
import { activeReadingIndex, adjacentReadingStop, detailReadingOrder, projectReading, slideOpeningIndex } from '@/components/one-pager/detailReadingOrder'
import type { MosaicViewerProps } from '@/components/mosaic/useMosaicViewerTransition'
import type { ComparisonState } from '@/components/mosaic/types'
import { galleryProject } from '@/components/gallery/projects'
import { mosaicProjects } from '@/lib/mosaic'

const project = galleryProject(mosaicProjects.find(item => item.id === 'loopio')!)
const noop = () => {}
const projectNavigation = {
  projects: [
    { ...project, id: 'freshbooks', title: 'Draft FreshBooks' },
    project,
    { ...project, id: 'radio-app', title: 'Radio App' },
  ],
  select: noop,
}

function dock(
  phase: ComparisonState,
  expanded = true,
  options: Partial<MosaicViewerProps> = {},
  sheet?: ProjectDetailsSheet,
  layout?: DetailsLayout,
) {
  const { media } = options.project ?? project
  const index = options.index ?? 0
  const order = projectReading(media)
  return renderToStaticMarkup(
    <ProjectDetailsDock
      reading={{ ...order, position: activeReadingIndex(order.stops, index, media[index], phase), navigate: noop, arrival: null }}
      viewer={{
        project, index: 0, open: true, origin: null,
        onIndexChange: noop, onRequestClose: noop, onExited: noop,
        ...options,
      }}
      expanded={expanded}
      browseProjects={options.projectNavigation ? noop : undefined}
      sheet={sheet}
      layout={layout}
      disabled={false}
      phase={phase}
      selectSlide={noop}
      selectPhase={noop}
    />,
  )
}

it('keeps the project heading plain and consistent during loading', () => {
  const html = dock('before', true, { projectNavigation })
  const heading = html.match(/<h2\b[\s\S]*?<\/h2>/)![0]
  expect(heading).toContain(project.title)
  expect(heading).not.toMatch(/<button|aria-haspopup|fa-caret-down/)
  const loading = renderToStaticMarkup(
    <MosaicViewerLoader
      project={project} projectNavigation={projectNavigation} dockedDetails
      index={0} open origin={null} onIndexChange={noop} onRequestClose={noop} onExited={noop}
    />,
  )
  const header = (markup: string) => markup.match(/<header\b[\s\S]*?<\/header>/)![0]
    .replaceAll(/_R_[\w]+_/g, 'id')
  expect(header(loading)).toEqual(header(html))
  expect(html).not.toContain('data-project-switcher')
})

it('starts the menu with projects collapsed and preserves the current step inside its project', () => {
  const homepage = renderToStaticMarkup(
    <ProjectTreeDialog navigation={projectNavigation} opener={{} as HTMLButtonElement} dismiss={noop} />,
  )
  expect(homepage).not.toContain('aria-current=')
  expect(homepage).toMatch(/<h3[^>]*>Product Redesigns<\/h3>/)
  expect(homepage).toMatch(/<h3[^>]*>Apps &amp; Tools<\/h3>/)
  expect(homepage.match(/--slide-count:\d+/g)).toEqual(['--slide-count:2', '--slide-count:1'])
  expect(drawerState(homepage, project.title)).toEqual({ expanded: false, inert: true })

  function tree(projects: typeof projectNavigation.projects) {
    return renderToStaticMarkup(
      <ProjectTreeDialog
        navigation={{ ...projectNavigation, projects }}
        active={{ project, index: 0, position: 1, full: false, navigate: noop }}
        opener={{} as HTMLButtonElement} dismiss={noop}
      />,
    )
  }
  const html = tree(projectNavigation.projects)
  expect(html).toContain('data-project-tree=""')
  expect(html).toContain('aria-label="Close projects"')
  const branches = Array.from(html.matchAll(/<button[^>]*aria-label="(?:Expand|Collapse) ([^"]+)"[^>]*aria-expanded="(true|false)"[^>]*><\/button>/g),
    match => [match[1], match[2]])
  expect(branches).toEqual([
    ['Draft FreshBooks', 'false'], ['Before/After', 'false'],
    [project.title, 'false'], ['Before/After', 'true'],
    ['Radio App', 'false'], ['Before/After', 'false'],
  ])
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  const selected = html.match(/<button[^>]*aria-current="page"[^>]*>[^]*?<\/button>/)?.[0]
  expect(selected).toContain('data-expanded="false"')
  expect(selected).toContain(`>${project.title}</span>`)
  expect(html.match(/aria-current="step"/g)).toHaveLength(1)
  expect(html.match(/<button[^>]*data-expanded=/g)).toHaveLength(branches.length)
  expect(html).not.toMatch(/<button[^>]*data-expanded=[^>]*aria-expanded=/)
  expect(html).toMatch(/aria-label="The Results"[^>]*aria-current="step"/)
  expect(html).toMatch(/>The Challenge<\/span><small[^>]*>Before</)
  expect(html).toMatch(/>The Results<\/span><small[^>]*>After</)
  expect(html).not.toMatch(/<small[^>]*>Slide /)
  expect(drawerState(html, project.title)).toEqual({ expanded: false, inert: true })
  expect(drawerState(html, 'Radio App')).toEqual({ expanded: false, inert: true })
  expect(html).not.toContain('<details')
  const reordered = tree([...projectNavigation.projects].reverse())
  expect(reordered.indexOf('>Loopio<')).toBeLessThan(reordered.indexOf('>Draft FreshBooks<'))
})

it('moves a portrait sheet one stop or across the preview in a single drag', () => {
  expect(sheetAfterDrag('preview', -31, 400, 400)).toBe('preview')
  expect(sheetAfterDrag('preview', -32, 400, 400)).toBe('collapsed')
  expect(sheetAfterDrag('collapsed', 32, 45, 400)).toBe('preview')
  expect(sheetAfterDrag('collapsed', 355, 45, 400)).toBe('preview')
  expect(sheetAfterDrag('collapsed', 356, 45, 400)).toBe('full')
  expect(sheetAfterDrag('full', -32, 900, 400)).toBe('preview')
  expect(sheetAfterDrag('full', -501, 900, 400)).toBe('collapsed')
})

it.each(['collapsed', 'preview', 'full'] as const)('exposes the correct portrait controls when %s', position => {
  const full = position === 'full'
  const collapsed = position === 'collapsed'
  const html = dock('before', true, { projectNavigation, elasticSlideGap: true }, { position, setPosition: noop, handle: { current: null } })
  expect(html).toContain(`data-sheet="${position}"`)
  expect(html).not.toContain('data-elastic-slide-gap')
  const toolbar = full ? html : renderToStaticMarkup(<MosaicViewerToolbar ready browse={noop} close={noop} />)
  expect(toolbar.match(/data-project-launcher=""/g)).toHaveLength(1)
  expect(toolbar).toContain('aria-haspopup="dialog"')
  expect(toolbar).toMatch(/aria-label="Display mode"[^]*aria-label="Browse projects"[^]*fa-bars[^]*fa-xmark/)
  expect(html.includes('data-project-launcher=""')).toBe(full)
  expect(html.match(/<h3\b[^]*?<\/h3>/)![0]).not.toMatch(/<button|aria-haspopup|fa-bars/)
  expect(html.includes('data-reading-preview=""')).toBe(!full)
  expect(html.includes('Visit Loopio')).toBe(full)
  expect(html.includes('aria-label="Minimize project details"')).toBe(full)
  expect(html.includes('fa-xmark')).toBe(full)
  expect(html.includes('aria-label="Display mode"')).toBe(full)
  expect(html).not.toContain('aria-label="Close this Project"')
  expect(html).not.toContain('data-project-switcher')
  expect(html).not.toContain('role="menu"')
  const label = full ? 'Collapse project details' : 'Expand project details'
  const handle = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))![0]
  expect(handle).toContain(`aria-expanded="${full}"`)
  const regionId = handle.match(/aria-controls="([^"]+)"/)![1]
  const region = html.match(new RegExp(`<div[^>]*id="${regionId}"[^>]*>`))![0]
  expect(region).toContain('aria-label="Project details"')
  expect(region.includes('inert=""')).toBe(collapsed)
  if (!full) expect(html).toMatch(/data-reading-preview=""[^>]*inert=""/)
  const shell = renderToStaticMarkup(
    <ProjectViewerShell expanded sheetFull={full} details="Details" filmstrip={<nav>Slides</nav>}>Media</ProjectViewerShell>,
  )
  expect(shell.match(/<div[^>]*data-project-viewer-stage[^>]*>/)![0].includes('inert=""')).toBe(full)
  expect(shell).toMatch(/Media<\/div><div[^>]*>Details<\/div><nav>Slides<\/nav>/)
})

function drawerState(html: string, title: string) {
  const buttons = Array.from(html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g))
  const button = buttons.find(match => match[2].match(/data-copy-label=""[^>]*>([^<]*)/)?.[1] === title)
  const toggle = buttons.find(match =>
    match[1].includes(`aria-label="Expand ${title}"`) || match[1].includes(`aria-label="Collapse ${title}"`)) ?? button
  const panelId = toggle?.[1].match(/aria-controls="([^"]+)"/)?.[1]
  expect(panelId).toBeTruthy()
  const panel = html.match(new RegExp(`<div[^>]*id="${panelId}"[^>]*>`))
  expect(panel).toBeTruthy()
  const expanded = toggle![1].includes('aria-expanded="true"')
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
  expect(html).toMatch(/<h3\b[^>]*><span>A History of Clearing Houses<\/span><\/h3>/)
  expect(html).not.toContain('Slide One')
  expect(html).toContain('The first major challenge')
  expect(html).not.toContain('aria-expanded=')
  expect(html).not.toContain('Back to Start')
  expect(html).not.toContain('>Next<')
  const stops = detailReadingOrder(cycles.media)
  expect(adjacentReadingStop(stops, 0, 1)).toBeNull()
})

it('offers Next Project on a single slide and only after the final comparison side', () => {
  const one = { ...project, media: [project.media[1]] }
  const comparison = { ...project, media: [project.media[0]] }
  for (const layout of ['tree', 'compact', 'split'] as const) {
    const html = dock('midpoint', true, { project: one, projectNavigation }, undefined, layout)
    expect(html).toMatch(/>Next Project<[\s\S]*data-face-slot="right"/)
    expect(html).not.toContain('>Back to Start<')
  }
  const options = { project: comparison, projectNavigation }
  expect(dock('before', true, options, undefined, 'compact')).not.toContain('>Next Project<')
  expect(dock('after', true, options, undefined, 'compact')).toContain('>Next Project<')
})

it('follows the live project order, wraps to the first project and preserves the sheet and input mode', () => {
  const select = vi.fn()
  const projects = [...projectNavigation.projects].reverse()
  const action = (index: number, full: boolean) => nextProjectAction({
    project: projects[index], projectNavigation: { ...projectNavigation, projects, select },
    open: true, index: 1, origin: null, onIndexChange: noop, onRequestClose: noop, onExited: noop,
  }, full)
  action(0, false)!.props.onClick({ detail: 1 })
  expect(select).toHaveBeenCalledWith(projects[1], { mediaId: project.media[0].id, scope: 'before', full: false }, false)
  const wrap = action(2, true)!
  expect(renderToStaticMarkup(wrap)).toMatch(/>Back to First Project<[\s\S]*data-face-slot="right"/)
  wrap.props.onClick({ detail: 0 })
  expect(select).toHaveBeenCalledWith(projects[0], { mediaId: project.media[0].id, scope: 'before', full: true }, true)
})

it('advances from Before to After to slide two, then offers the next project', () => {
  const stops = detailReadingOrder(project.media)
  expect(stops.map((_, index) => adjacentReadingStop(stops, index, 1))).toEqual([
    { position: 1, stop: { slideIndex: 0, scope: 'after' } },
    { position: 2, stop: { slideIndex: 1, scope: 'slide' } },
    null,
  ])
  const html = dock('before', true, { projectNavigation })
  expect(html).not.toContain('Back to Start')
  const buttons = Array.from(html.matchAll(/<p\b[^>]*>\s*(<button\b[^>]*>[\s\S]*?<\/button>)\s*<\/p>/g), match => match[1])
  expect(buttons).toHaveLength(3)
  for (const button of buttons.slice(0, 2)) expect(button).toMatch(/>Next<[\s\S]*data-face-slot="right"[\s\S]*fa-caret-right/)
  expect(buttons[2]).toMatch(/>Next Project<[\s\S]*data-face-slot="right"[\s\S]*fa-caret-right/)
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
  expect(adjacentReadingStop(stops, 2, 1)?.stop).toEqual({ slideIndex: 1, scope: 'slide', note: media[1].annotations.slide[0] })
  expect(slideOpeningIndex(stops, 0)).toBe(0)
  expect(slideOpeningIndex(stops, 1)).toBe(4)
  expect(adjacentReadingStop(stops, 3, -1)?.stop).toBe(stops[2])
  expect(adjacentReadingStop(stops, 0, -1)).toBeNull()
  expect(adjacentReadingStop(stops, stops.length - 1, 1)).toBeNull()
  const html = dock('before', true, { project: { ...project, media }, projectNavigation })
  expect(Array.from(html.matchAll(/data-reading-heading="(\d+)"/g), match => Number(match[1]))).toEqual(stops.map((_, i) => i))
  expect(html.match(/>Next</g)).toHaveLength(stops.length - 1)
  expect(html.match(/>Next Project</g)).toHaveLength(1)
  const comparison = detailReadingOrder([media[1]])
  expect(comparison[slideOpeningIndex(comparison, 0)]).toEqual({ slideIndex: 0, scope: 'before' })
})

it.each(['before', 'after'] as const)(
  'opens the active comparison and its %s notes',
  phase => {
    const html = dock(phase)
    expect(drawerState(html, 'Before/After')).toEqual({ expanded: true, inert: false })
    expect(drawerState(html, 'Documenting the System')).toEqual({ expanded: false, inert: true })
    const captions = Array.from(html.matchAll(/<small\b[^>]*>([^<]*)<\/small>/g), match => match[1])
    expect(captions).toEqual(['Before', 'After'])
    expect(html).not.toContain('Midpoint')
    for (const [side, title] of [['before', 'The Challenge'], ['after', 'The Results']]) {
      const active = phase === side
      expect(drawerState(html, title)).toEqual({ expanded: active, inert: !active })
    }
    expect(html).not.toContain('Minimize notes')
    expect(html).toContain('Product Redesigns')
    expect(html).toContain('aria-label="Project details"')
  },
)

it('follows an ordinary slide selection and keeps collapsed dock content inert', () => {
  const html = dock('midpoint', false, { index: 1 })
  expect(drawerState(html, 'Before/After')).toEqual({ expanded: false, inert: true })
  expect(drawerState(html, 'Documenting the System')).toEqual({ expanded: true, inert: false })
  expect(drawerState(html, 'The Challenge')).toEqual({ expanded: false, inert: true })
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

it('keeps the compact slide title edit shortcut separate from project navigation', () => {
  const html = dock('after', true, {
    projectNavigation,
    renderDetailTitle: (_project, _media, _phase, title) => ({
      title, editor: () => <input aria-label="Edit slide title" />,
    }),
  }, undefined, 'compact')
  const button = html.match(/<h3[^>]*><button[^>]*>/)![0]
  expect(button).toContain('aria-keyshortcuts="Meta+E"')
  expect(button).not.toMatch(/aria-haspopup|data-project-launcher/)
  expect(html).not.toContain('<input')
})

it('groups compact destinations in reading order and keeps the count on the active slide', () => {
  const preview: ProjectDetailsSheet = { position: 'preview', setPosition: noop, handle: { current: null } }
  const first = dock('before', true, {}, preview, 'split')
  expect(first).toContain('Visit Loopio')
  expect(first).not.toContain('data-reading-preview')
  expect(first).toMatch(/<div[^>]*aria-label="Project details"[^>]*tabindex="0"/)
  expect(first).toContain('Slide 1 / 2')
  expect(first).toMatch(/<h3[^>]*><span[^>]*>Before\/After<\/span><small[^>]*>Slide 1 \/ 2</)
  expect(first).toMatch(/<h4[^>]*><span[^>]*>The Challenge</)
  expect(first).toContain('>Next<')
  expect(first).not.toContain('>Previous<')
  expect(first).not.toContain('fa-square-minus')
  const after = dock('after', true, {}, preview)
  expect(after).toContain('Slide 1 / 2')
  expect(after).toMatch(/<h4[^>]*><span[^>]*>The Results</)
  expect(after).toContain('>Previous<')
  expect(after).toContain('>Next<')
  const last = dock('midpoint', true, { index: 1, projectNavigation }, undefined, 'compact')
  expect(last).toContain('Slide 2 / 2')
  expect(last).toMatch(/<h3[^>]*><span[^>]*>Documenting the System<\/span><small[^>]*>Slide 2 \/ 2</)
  expect(last).toContain('>Previous<')
  expect(last).not.toContain('Back to Start')
  expect(last).toContain('>Next Project<')
  expect(last).not.toContain('>Next<')
})

it('keeps the compact heading plain and omits unnecessary controls on a single slide', () => {
  const one = (index: number) => ({ project: { ...project, media: [project.media[index]] } })
  const comparison = dock('after', true, one(0), undefined, 'compact')
  expect(comparison).not.toContain('data-project-launcher')
  expect(comparison).not.toContain('Slide 1 / 1')
  expect(comparison).toContain('>Previous<')
  expect(comparison).not.toContain('Back to Start')
  const plain = dock('midpoint', true, one(1), undefined, 'compact')
  expect(plain).toContain('Documenting the System')
  expect(plain).not.toContain('data-project-launcher')
  expect(plain).not.toMatch(/Slide 1 \/ 1|Back to Start|>Next<|>Previous</)
})

it('matches an annotation by media, side and ID and falls back to the side when cleared', () => {
  const note = { id: 'same', title: 'A detail', markdown: 'Text', rect: { x: 0, y: 0, width: 1, height: 1 } }
  const media = { ...project.media[0], annotations: { slide: [note], before: [note], after: [note] } }
  const stops = detailReadingOrder([media, project.media[1]])
  const selected = { mediaId: media.id, scope: 'after' as const, id: note.id, fromRegion: false }
  expect(activeReadingIndex(stops, 0, media, 'after', selected)).toBe(4)
  expect(activeReadingIndex(stops, 0, media, 'after', null)).toBe(3)
  expect(activeReadingIndex(stops, 0, media, 'midpoint')).toBe(1)
  expect(activeReadingIndex(stops, 1, project.media[1], 'midpoint', selected)).toBe(5)
  expect(slideOpeningIndex(stops, 0)).toBe(1)
})
