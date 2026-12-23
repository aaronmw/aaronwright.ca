import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import {
  onePagerGroups,
  onePagerProjects,
  orderedProjects,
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
      expect(markup.match(/<section[^>]*\bsnap-center\b[^>]*data-one-pager-project=/g)).toHaveLength(projects.length)
      expect(markup).not.toMatch(/<div[^>]*\bsnap-center\b[^>]*data-gallery-slot=/)
      expect(markup.match(/data-project-launcher/g) ?? []).toHaveLength(path === '/' ? 1 : 0)
      if (path === '/') {
        expect(markup).toMatch(/aria-label="Display mode"[^]*aria-label="Browse projects"/)
        expect(markup).toContain('50vmin, 25vmin')
        expect(markup).toMatch(/srcset="[^"]*portrait-away/i)
        expect(markup).not.toContain('portrait-camera')
        expect(markup.match(/data-media-placeholder/g)).toHaveLength(projects.length + 1)
        expect(markup).not.toMatch(/<video|data-image-comparison|data-media-preview/)
      }
      if (gated) expect(markup).toContain('data-five-by-five="snake"')
    } finally {
      route.pathname = '/'
    }
  })

  it('preserves authored types and order without mutating Gallery or Work media', () => {
    expect(onePagerGroups.map(group => group.title)).toEqual([
      'Product Redesigns',
      'Apps & Tools',
      'Websites',
    ])
    expect(projects.map(project => project.id)).toEqual([
      'freshbooks',
      'loopio',
      'aarons-toolbox',
      'nextphrase-dot-app',
      'radio-app',
      'gift-exchanges',
      'cycles-dot-money',
      'informal-systems',
      'age-dot-fund',
    ])
    expect(projects[0].media[0].comparison).toBeDefined()
    expect(projects[2].media).toHaveLength(6)
    expect(
      mosaicProjects.every(
        project => project.media.length === 1 && !project.media[0].comparison,
      ),
    ).toBe(true)
  })
  it('keeps the original category anchor and card positions in sync after renaming and reordering', () => {
    const store = createNoteDraftStore(projects, {})
    store.change(captionKey('apps-tools', 'category'), 'Apps & **Toolz**')
    const groups = store.projectGroups(store.getSnapshot(), {
      'apps-tools': ['radio-app', 'aarons-toolbox', 'nextphrase-dot-app', 'gift-exchanges'],
    })
    const markup = renderToStaticMarkup(
      <PageCopyContext.Provider value={{
        projectGroups: groups,
        text: (field, render) => render(pageCopy[field]),
        action: (_id, source, _label, render) => render(source),
      }}>
        <OnePager {...props} projects={orderedProjects(projects, groups)} />
      </PageCopyContext.Provider>,
    )
    expect(markup).toMatch(/<a href="#apps-tools"[^>]*>(?:(?!<\/a>).)*Apps &amp; Toolz/)
    expect(markup).toMatch(/<span id="apps-tools"[^>]*>Apps &amp; Toolz<\/span>/)
    expect(markup.match(/>Apps &amp; Toolz<\/p>/g)).toHaveLength(4)
    expect(markup).toMatch(/id="apps-tools"[^>]*>Apps &amp; Toolz<\/span><section[^>]*data-one-pager-project="radio-app"/)
    expect(markup.match(/data-one-pager-project="radio-app"[\s\S]*?data-gallery-slot="(\d+)"/)?.[1]).toBe('2')
  })
  it('renders a text-first semantic outline with one accessible external summary per card', () => {
    const markup = renderToStaticMarkup(<OnePager {...props} />)
    expect(markup.match(/data-one-pager-hero="true"/g)).toHaveLength(1)
    expect(markup.match(/data-one-pager-hero-content="true"/g)).toHaveLength(1)
    // Each presentation has a heading. The compact bar is hidden until the large heading becomes inert.
    const [expanded, compact] = markup.split('data-one-pager-compact-bar="true"')
    expect(expanded.match(/<h1\b/g)).toHaveLength(1)
    expect(compact.match(/<h1\b/g)).toHaveLength(1)
    for (const title of portfolioIdentity.role) {
      expect(expanded).toContain(title)
      expect(compact).toContain(title)
    }
    expect(markup.match(/<h2\b/g)).toHaveLength(1)
    expect(markup).toContain('>Projects</h2>')
    expect(markup).not.toContain('aria-label="Edit ')
    expect(markup.match(/aria-label="Project types"/g)).toHaveLength(1)
    const typeNav = markup.match(/<nav[^>]*aria-label="Project types"[^>]*>(.*?)<\/nav>/)?.[1] ?? ''
    for (const group of onePagerGroups) {
      const link = typeNav.match(new RegExp(`<a[^>]*href="#${group.id}"[^>]*>(.*?)</a>`))?.[1]
      expect(link?.replace(/<[^>]+>/g, '')).toBe(group.title.replace('&', '&amp;'))
      expect(markup).toMatch(new RegExp(`<span id="${group.id}"[^>]*>[^<]*</span><section[^>]*data-one-pager-project="${group.projects[0]}"`))
      expect(
        markup.split(`>${group.title.replace('&', '&amp;')}</p>`),
      ).toHaveLength(group.projects.length + 1)
    }
    expect(markup.match(/<h3\b/g)).toHaveLength(9)
    expect(markup.match(/data-sizing="square"/g)).toHaveLength(9)
    expect(markup.match(/tabindex="0" data-one-pager-section=""/gi)).toHaveLength(4)
    expect(markup.match(/tabindex="-1" data-one-pager-section=""/gi)).toHaveLength(projects.length)
    expect(markup.match(/data-mosaic-project="[^"]+" disabled="" tabindex="-1"/gi)).toHaveLength(projects.length)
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
    expect(markup).not.toContain('data-comparison-value')
    expect(markup).not.toContain('<source')
    expect(markup).not.toMatch(/<video[^>]*src=/)
    expect(markup).not.toContain('type="range"')
    expect(markup).toContain('https://www.figma.com/@aaronmw')
    expect(markup).toContain('I bring more than twenty years of experience')
    expect(markup).toMatch(
      /<em\b[^>]*>designing<\/em>, <em\b[^>]*>developing<\/em>, and <em\b[^>]*>shipping<\/em> software\./,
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
    const [expanded, compact] = markup.split('data-one-pager-compact-bar="true"')
    for (const presentation of [expanded, compact]) {
      expect(presentation.match(/data-edit-field="name"/g)).toHaveLength(1)
      expect(presentation.match(/data-edit-field="role"/g)).toHaveLength(1)
    }
    const intro = Array.from(markup.matchAll(/data-portfolio-tuning="intro\.([^"]+)"/g), match => match[1])
    expect(intro).toEqual(['hero', 'headline', 'avatar', 'biography'])
    const avatar = markup.match(/data-portfolio-tuning="intro\.avatar"[^>]+/)?.[0]
    expect(avatar).not.toContain('--avatar-diameter:')
    expect(avatar).toContain('size-(--avatar-diameter)')
    expect(avatar).toContain('--dp-zoom:125%')
    expect(avatar).toContain('--dp-pan-x:76%')
    expect(markup.match(/\bdp-pan-zoom\b/g)).toHaveLength(1)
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
  it.each([0, 1])('loads comparison %i at the middle split and retains Gallery gestures', index => {
    const markup = renderToStaticMarkup(
      <GalleryCard
        project={projects[index]}
        index={index}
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
    expect(markup).toContain(projects[index].summary)
    expect(markup).toContain('data-comparison-value="50"')
    expect(markup.match(/<img[^>]+srcSet=/gi)).toHaveLength(2)
    expect(markup).toContain('data-scroll-axis="horizontal"')
    expect(markup).toContain('snap-center')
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
  it('centres the whole return project without animated travel or moving focus', () => {
    const sections = projects.map(() => ({ scrollIntoView: vi.fn() }))
    const cards = projects.map((project, index) => ({
      dataset: { mosaicProject: project.slug },
      closest: (selector: string) => selector === '[data-one-pager-project]' ? sections[index] : null,
    }))
    const root = { querySelectorAll: () => cards } as unknown as HTMLElement
    positionOnePagerProject(projects[6], root)
    expect(sections[6].scrollIntoView).toHaveBeenCalledWith({
      block: 'center',
      inline: 'nearest',
      behavior: 'instant',
    })
    expect(sections[0].scrollIntoView).not.toHaveBeenCalled()
    positionOnePagerProject({ ...projects[0], slug: 'unknown' }, root)
    expect(sections[0].scrollIntoView).not.toHaveBeenCalled()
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
  const midpoint = (key?: string) => createComparisonDraftStore(projects, key)
    .getSnapshot().find(project => project.id === 'loopio')!.comparisonBlurbs?.midpoint
  expect(midpoint(comparisonKey)).toBe('One pager')
  expect(midpoint()).not.toBe('One pager')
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
