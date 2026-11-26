import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import {
  onePagerGroups,
  onePagerProjects,
  positionOnePagerProject,
} from '@/components/one-pager/projects'
import {
  readMosaicLocation,
  mosaicUrl,
  legacyMosaicRedirectUrl,
} from '@/components/mosaic/routing'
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
  it('preserves authored types and order without mutating Gallery or Work media', () => {
    expect(onePagerGroups.map(group => group.title)).toEqual([
      'Product redesigns',
      'Websites',
      'Apps & tools',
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
  it('renders a text-first semantic outline with one accessible external summary per card', () => {
    const markup = renderToStaticMarkup(<OnePager {...props} />)
    expect(markup.match(/data-one-pager-hero="true"/g)).toHaveLength(1)
    expect(markup.match(/data-one-pager-hero-content="true"/g)).toHaveLength(1)
    expect(markup.match(/<h1\b/g)).toHaveLength(1)
    expect(markup.match(/<h2\b/g)).toHaveLength(1)
    expect(markup).toContain('>Recent Projects</h2>')
    for (const group of onePagerGroups) {
      expect(
        markup.split(`>${group.title.replace('&', '&amp;')}</p>`),
      ).toHaveLength(group.projects.length + 1)
    }
    expect(markup.match(/<h3\b/g)).toHaveLength(9)
    expect(markup.match(/data-sizing="square"/g)).toHaveLength(9)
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
    for (const project of projects) {
      expect(markup).toContain(
        `--one-pager-project-text:${onePagerTheme(project.id).text}`,
      )
      expect(markup).toContain(
        `--one-pager-project-muted:${onePagerTheme(project.id).muted}`,
      )
    }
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
    expect(markup).toContain('Reset cards')
    expect(markup).toContain('Pointer tilt')
    expect(markup).toContain('Copy Notes positions')
    expect(markup).toContain('Copy comparison blurbs')
    expect(markup).toContain('Copy changed Notes')
    expect(markup).not.toContain('Straight shelf')
    expect(markup).not.toContain('Gap ·')
    expect(markup).not.toContain('Height ·')
  })
})

describe('One-pager routes and return destinations', () => {
  it.each(projects)(
    'isolates $slug and starts direct openings on the first slide',
    project => {
      const url = mosaicUrl('/one-pager', project)
      expect(readMosaicLocation(url, projects, '/one-pager')).toEqual({
        project,
        index: 0,
      })
      expect(readMosaicLocation(url, projects)).toBeNull()
      expect(readMosaicLocation(url, projects, '/gallery')).toBeNull()
      expect(
        readMosaicLocation(
          mosaicUrl('/gallery', project),
          projects,
          '/one-pager',
        ),
      ).toBeNull()
    },
  )
  it('keeps canonical slugs and rejects About or malformed nested routes', () => {
    expect(
      legacyMosaicRedirectUrl(
        { project: 'nextphrase-dot-app', slide: '2' },
        projects,
        '/one-pager',
      ),
    ).toBe('/one-pager/nextphrase')
    expect(
      readMosaicLocation('/one-pager/about', projects, '/one-pager'),
    ).toBeNull()
    expect(
      readMosaicLocation('/one-pager/loopio/extra', projects, '/one-pager'),
    ).toBeNull()
  })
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

it('marks experiment routes noindex with the equivalent Work canonical metadata', async () => {
  const { metadata } = await import('@/app/one-pager/page')
  const { generateMetadata } = await import('@/app/one-pager/[workSlug]/page')
  expect(metadata.robots).toEqual({ index: false, follow: false })
  expect(metadata.alternates?.canonical).toBe('https://aaronwright.ca/work')
  const project = await generateMetadata({
    params: Promise.resolve({ workSlug: 'loopio' }),
    searchParams: Promise.resolve({}),
  })
  expect(project.robots).toEqual({ index: false, follow: false })
  expect(project.alternates?.canonical).toBe(
    'https://aaronwright.ca/work/loopio',
  )
})
