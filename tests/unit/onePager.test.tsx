import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import {
  onePagerGroups,
  onePagerProjects,
  positionOnePagerProject,
} from '@/components/one-pager/projects'
import { readMosaicLocation, mosaicUrl } from '@/components/mosaic/routing'
import { PageCopyContext } from '@/components/one-pager/PageCopy'
import { captionKey, createNoteDraftStore } from '@/components/one-pager/noteDrafts'
import { pageCopy } from '@/components/one-pager/pageCopyFields'
import { ProjectCaption } from '@/components/one-pager/ProjectCaption'
import { OnePager } from '@/components/one-pager/OnePager'
import { onePagerTheme } from '@/components/one-pager/themes'
import {
  PortfolioAboutHeadline,
  PortfolioAboutLinks,
} from '@/components/portfolio/presentation/PortfolioAboutContent'
import { portfolioIdentity } from '@/lib/portfolioIdentity'
import { GalleryCard } from '@/components/gallery/GalleryCard'
import { OnePagerDevelopment } from '@/components/one-pager/OnePagerDevelopment'
import {
  createComparisonDraftStore,
  COMPARISON_DRAFT_KEY,
} from '@/components/gallery/comparisonDrafts'
import {
  createNotesPositionStore,
  NOTES_DRAFT_KEY,
} from '@/components/gallery/notesDrafts'

const route = vi.hoisted(() => ({ pathname: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }))
vi.mock('@/lib/mosaicFonts', () => ({ mosaicFont: { className: 'test-font' } }))
const projects = onePagerProjects(mosaicProjects)
const props = {
  projects,
  galleryTitle: 'Portfolio',
  biography: mosaicProjects.find(project => project.about)!.about!
    .overviewMarkdown,
}
afterEach(() => vi.unstubAllGlobals())

describe('One-pager structure and shared presentation', () => {
  it.each([
    ['/', false, false], ['/', true, true],
    ['/work/freshbooks', false, true], ['/work/freshbooks', true, true],
  ] as const)('renders the first paint for %s (development=%s)', (path, development, gated) => {
    route.pathname = path
    try {
      const markup = renderToStaticMarkup(development
        ? <OnePagerDevelopment {...props} descriptions={{}} />
        : <OnePager {...props} />)
      expect(markup.includes('data-portfolio-loading')).toBe(gated)
      expect(/<main[^>]* inert=""/.test(markup)).toBe(gated)
      if (gated) expect(markup).toContain('data-five-by-five="snake"')
    } finally {
      route.pathname = '/'
    }
  })

  it('preserves authored types and order without mutating Gallery or Work media', () => {
    expect(onePagerGroups.map(group => group.title)).toEqual([
      'Product redesigns',
      'Websites',
      'Apps & Tools',
    ])
    expect(projects.map(project => project.id)).toEqual([
      'loopio',
      'freshbooks',
      'cycles-dot-money',
      'informal-systems',
      'age-dot-fund',
      'aarons-toolbox',
      'nextphrase-dot-app',
      'radio-app',
      'gift-exchanges',
    ])
    expect(projects[0].media[0].comparison).toBeDefined()
    expect(projects[5].media).toHaveLength(6)
    expect(
      mosaicProjects.every(
        project => project.media.length === 1 && !project.media[0].comparison,
      ),
    ).toBe(true)
  })
  it('uses an edited category title for its nav link and cards while keeping the original anchor', () => {
    const store = createNoteDraftStore(projects, {})
    store.change(captionKey('apps-tools', 'category'), 'Apps & **Toolz**')
    const markup = renderToStaticMarkup(
      <PageCopyContext.Provider value={{
        projectGroups: store.projectGroups(store.getSnapshot()),
        text: (field, render) => render(pageCopy[field]),
        action: (_id, source, _label, render) => render(source),
      }}>
        <OnePager {...props} />
      </PageCopyContext.Provider>,
    )
    expect(markup).toMatch(/<a href="#apps-tools"[^>]*>(?:(?!<\/a>).)*Apps &amp; Toolz/)
    expect(markup).toMatch(/<span id="apps-tools"[^>]*>Apps &amp; Toolz<\/span>/)
    expect(markup.match(/>Apps &amp; Toolz<\/p>/g)).toHaveLength(4)
  })
  it('renders a text-first semantic outline with one accessible external summary per card', () => {
    const markup = renderToStaticMarkup(<OnePager {...props} />)
    expect(markup.match(/data-one-pager-hero="true"/g)).toHaveLength(1)
    expect(markup.match(/data-one-pager-hero-content="true"/g)).toHaveLength(1)
    // Each presentation has a heading. The compact bar is hidden until the large heading becomes inert.
    const [expanded, compact] = markup.split('data-one-pager-compact-bar="true"')
    expect(expanded.match(/<h1\b/g)).toHaveLength(1)
    expect(compact.match(/<h1\b/g)).toHaveLength(1)
    expect(markup.match(/<h2\b/g)).toHaveLength(1)
    expect(markup).toContain('>Recent Projects</h2>')
    expect(markup).not.toContain('aria-label="Edit ')
    const typeNav = markup.match(/<nav[^>]*aria-label="Project types"[^>]*>(.*?)<\/nav>/)?.[1] ?? ''
    for (const group of onePagerGroups) {
      const link = typeNav.match(new RegExp(`<a[^>]*href="#${group.id}"[^>]*>(.*?)</a>`))?.[1]
      expect(link).toContain(group.title.replace('&', '&amp;'))
      expect(link).toContain(`>${group.projects.length}</span>`)
      expect(markup).toMatch(new RegExp(`<span id="${group.id}"[^>]*>[^<]*</span><section[^>]*data-one-pager-project="${group.projects[0]}"`))
      expect(
        markup.split(`>${group.title.replace('&', '&amp;')}</p>`),
      ).toHaveLength(group.projects.length + 1)
    }
    expect(markup.match(/<h3\b/g)).toHaveLength(9)
    expect(markup.match(/data-sizing="square"/g)).toHaveLength(9)
    expect(markup.match(/tabindex="0" data-one-pager-section=""/gi)).toHaveLength(4 + projects.length)
    expect(markup.match(/data-mosaic-project="[^"]+" tabindex="-1"/gi)).toHaveLength(projects.length)
    expect(markup).not.toContain('data-mosaic-logo')
    expect(markup).not.toContain('data-mosaic-project="about')
    expect(markup.match(/data-caption-side="right"/g)).toHaveLength(5)
    expect(markup.match(/data-caption-side="left"/g)).toHaveLength(4)
    for (const project of projects) {
      const summaryId = `one-pager-${project.id}-summary`
      expect(markup.match(new RegExp(`id="${summaryId}"`, 'g'))).toHaveLength(1)
      expect(markup).toContain(`aria-describedby="${summaryId}"`)
      expect(markup.indexOf(`id="${summaryId}"`)).toBeLessThan(
        markup.indexOf(`data-mosaic-project="${project.slug}"`),
      )
    }
    expect(markup.match(/data-comparison-value="50"/g)).toHaveLength(2)
    expect(markup).not.toContain('<source')
    expect(markup).not.toMatch(/<video[^>]*src=/)
    expect(markup).not.toContain('type="range"')
    expect(markup).toContain('https://www.figma.com/@aaronmw')
    expect(markup).toContain('20+ years of')
    expect(markup).toMatch(
      /<em\b[^>]*>user research, product design, rapid prototyping, architecting, developing, and iterating\.<\/em>/,
    )
    for (const project of projects) {
      const row = markup.match(
        new RegExp(`<section[^>]+data-one-pager-project="${project.id}"[^>]*>`),
      )?.[0]
      expect(row).toContain(
        `--portfolio-accent-decoration:${project.accentStyle!['--portfolio-accent-decoration']}`,
      )
      expect(project.viewerAccentStyle).toMatchObject({
        '--one-pager-light-surface': onePagerTheme(project.id).background,
        '--one-pager-dark-surface': onePagerTheme(project.id).text,
      })
      expect(
        mosaicProjects.find(item => item.id === project.id)?.accentStyle,
      ).toBeUndefined()
      expect(markup).toContain(
        `--one-pager-project-text:${onePagerTheme(project.id).text}`,
      )
      expect(markup).toContain(
        `--one-pager-project-muted:${onePagerTheme(project.id).muted}`,
      )
    }
  })
  it('binds the hero and section headings to their source IDs across the homepage and viewer', () => {
    const markup = renderToStaticMarkup(
      <PageCopyContext.Provider value={{
        tuning: { bind: () => () => {}, hasTarget: () => true },
        text: (field, render, editable) => (
          editable ? <span data-edit-field={field}>{render(pageCopy[field])}</span> : render(pageCopy[field])
        ),
        action: (_id, source, _label, render) => render(source),
      }}>
        <OnePager {...props} />
        <ProjectCaption project={projects[0]} heading="h2" />
      </PageCopyContext.Provider>,
    )
    for (const presentation of markup.split('data-one-pager-compact-bar="true"')) {
      expect(presentation.match(/data-edit-field="name"/g)).toHaveLength(1)
      expect(presentation.match(/data-edit-field="role"/g)).toHaveLength(1)
    }
    expect(markup).toContain('data-portfolio-tuning="intro.hero"')
    expect(markup).toContain('data-portfolio-tuning="intro.headline"')
    expect(markup).toMatch(/<h2[^>]*data-portfolio-tuning="projects.heading"/)
    for (const { id } of projects) {
      const section = markup.match(new RegExp(`<section[^>]+data-one-pager-project="${id}"[^>]*>`))?.[0]
      expect(section).toContain(`data-portfolio-tuning="projects.${id}.section"`)
      expect(markup).toContain(`<h3 data-portfolio-tuning="projects.${id}.heading"`)
    }
    expect(markup).toContain(`<h2 data-portfolio-tuning="projects.${projects[0].id}.heading"`)
    expect(renderToStaticMarkup(<OnePager {...props} />)).not.toContain('data-portfolio-tuning')
  })

  it('keeps shared About copy and prominent link sizing as the default', () => {
    const markup = renderToStaticMarkup(
      <>
        <PortfolioAboutHeadline />
        <PortfolioAboutLinks />
      </>,
    )
    expect(markup).toContain(portfolioIdentity.headline)
    expect(markup).toContain(portfolioIdentity.purpose)
    expect(markup).not.toContain('compact')
    expect(markup).not.toContain('--one-pager-project-text')
  })
  it('retains Gallery overlay captions and horizontal gestures by default', () => {
    const markup = renderToStaticMarkup(
      <GalleryCard
        project={projects[0]}
        index={0}
        angle={0}
        emphasized={false}
        dimmed={false}
        flat={false}
        interactive
        active={false}
        paused
        visited={false}
        onHover={() => {}}
        onFocus={() => {}}
        onOpen={() => {}}
      />,
    )
    expect(markup).toContain(projects[0].summary)
    expect(markup).toContain('data-scroll-axis="horizontal"')
    expect(markup).toContain('data-sizing="height"')
  })
  it('offers relevant shared editors without shelf presets or horizontal gap controls', () => {
    const markup = renderToStaticMarkup(
      <OnePagerDevelopment
        {...props}
        descriptions={authoredScreenshotDescriptions()}
      />,
    )
    expect(markup).toContain('aria-label="Project development tools"')
    const published = renderToStaticMarkup(<OnePager {...props} />)
    // Compare the complete category, title and description for every card.
    const captions = /<header[^>]*><p\b[^>]*>[\s\S]*?<\/p><h3 id="one-pager-[^"]+-title"[\s\S]*?<\/header><div id="one-pager-[^"]+-summary"[\s\S]*?<\/div>/g
    const publicCaptions = published.match(captions)
    expect(publicCaptions).toHaveLength(projects.length)
    expect(markup.match(captions)).toEqual(publicCaptions)
    expect(markup.match(/aria-label="Edit intro [^"]+"/g)).toEqual([
      'aria-label="Edit intro headline"',
    ])
    expect(markup).not.toContain('<textarea')
  })
})

describe('One-pager routes and return destinations', () => {
  it.each(projects)(
    'opens $slug from its public URL on its first slide',
    project => {
      expect(readMosaicLocation(mosaicUrl(project), projects)).toEqual({
        project,
        index: 0,
      })
    },
  )
  it('centers the exact return card without animated travel or moving focus', () => {
    const slots = projects.map(() => ({ scrollIntoView: vi.fn() }))
    const cards = projects.map((project, index) => ({
      dataset: { mosaicProject: project.slug },
      closest: () => slots[index],
    }))
    const root = { querySelectorAll: () => cards } as unknown as HTMLElement
    positionOnePagerProject(projects[6], root)
    expect(slots[6].scrollIntoView).toHaveBeenCalledWith({
      block: 'center',
      inline: 'nearest',
      behavior: 'instant',
    })
    expect(slots[0].scrollIntoView).not.toHaveBeenCalled()
    positionOnePagerProject({ ...projects[0], slug: 'unknown' }, root)
    expect(slots[0].scrollIntoView).not.toHaveBeenCalled()
  })
})

it('persists comparison and Notes drafts separately from Gallery', () => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  const comparisonKey = 'portfolio.one-pager.comparison-blurbs.v1'
  const notesKey = 'portfolio.one-pager.notes-positions.v1'
  const drafts = createComparisonDraftStore(projects, comparisonKey)
  drafts.change('loopio', { midpoint: 'One pager', before: '', after: '' })
  expect(
    createComparisonDraftStore(projects, comparisonKey).getSnapshot()[0]
      .comparisonBlurbs?.midpoint,
  ).toBe('One pager')
  expect(
    createComparisonDraftStore(projects).getSnapshot()[0].comparisonBlurbs
      ?.midpoint,
  ).not.toBe('One pager')
  createNotesPositionStore(notesKey).change('loopio', {
    vertical: 'top',
    horizontal: 'right',
  })
  expect(createNotesPositionStore(notesKey).getSnapshot().loopio).toEqual({
    vertical: 'top',
    horizontal: 'right',
  })
  expect(createNotesPositionStore().getSnapshot()).toEqual({})
  expect(saved.has(COMPARISON_DRAFT_KEY)).toBe(false)
  expect(saved.has(NOTES_DRAFT_KEY)).toBe(false)
})

it('publishes the one-pager and project URLs as indexable pages', async () => {
  const { metadata } = await import('@/app/(portfolio)/page')
  const { generateMetadata } =
    await import('@/app/(portfolio)/work/[workSlug]/[[...screenshotSlug]]/page')
  expect(metadata?.alternates?.canonical).toBe('https://aaronwright.ca/')
  const project = await generateMetadata({
    params: Promise.resolve({ workSlug: 'loopio' }),
    searchParams: Promise.resolve({}),
  })
  expect(project.robots).toBeUndefined()
  expect(project.alternates?.canonical).toBe(
    'https://aaronwright.ca/work/loopio',
  )
})
