import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '../../lib/mosaic'
import { getPortfolioProject, portfolioSlides } from '../../lib/portfolio'
import {
  PortfolioInlineMarkdown,
  PortfolioMarkdown,
} from '../../components/portfolio/presentation/PortfolioText'

describe('portfolio Markdown sanitization', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('preserves generated abbreviation titles', () => {
    const markup = renderToStaticMarkup(
      <PortfolioInlineMarkdown>
        {'<abbr title="User experience">UX</abbr>'}
      </PortfolioInlineMarkdown>,
    )

    expect(markup).toContain('<abbr title="User experience">UX</abbr>')
  })

  it('renders the NextPhrase abbreviation from the actual project copy', () => {
    const markup = renderToStaticMarkup(
      <PortfolioMarkdown>
        {getPortfolioProject('nextphrase')!.overviewMarkdown}
      </PortfolioMarkdown>,
    )

    expect(markup).toContain('<abbr title="Progressive Web App">PWA</abbr>')
  })

  it('expands the raw NextPhrase notes used by the one-pager', () => {
    const notes = mosaicProjects.find(project => project.id === 'nextphrase-dot-app')!.longSummary!
    const markup = renderToStaticMarkup(<PortfolioMarkdown>{notes}</PortfolioMarkdown>)
    expect(markup).toContain('simple <abbr title="Progressive Web App">PWA</abbr> because')
  })

  it.each([PortfolioInlineMarkdown, PortfolioMarkdown])('flags unknown terms only in development', Markdown => {
    const source = 'UX/UI, **APIs**, LEGO, LOT, UIkit, `SDK`, [PDF](/docs/PDF) and [ISED Canada](https://ised-isde.canada.ca/).'
    const linkedTerm = '<abbr title="Innovation, Science and Economic Development Canada">ISED</abbr> Canada'
    vi.stubEnv('NODE_ENV', 'development')
    const preview = renderToStaticMarkup(<Markdown>{source}</Markdown>)
    expect(preview).toContain('<abbr title="User Experience">UX</abbr>/<abbr title="User Interface">UI</abbr>')
    expect(preview).toMatch(/<strong><mark [^>]*data-unknown-acronym[^>]*>APIs<\/mark><\/strong>/)
    expect(preview.match(/<mark\b/g)).toHaveLength(1)
    expect(preview).toMatch(/<code[^>]*>SDK<\/code>/)
    expect(preview).toContain(linkedTerm)

    vi.stubEnv('NODE_ENV', 'production')
    const published = renderToStaticMarkup(<Markdown>{source}</Markdown>)
    expect(published).toContain('<strong>APIs</strong>')
    expect(published).toContain(linkedTerm)
    if (Markdown === PortfolioMarkdown) {
      expect(published).toMatch(/<a href="https:\/\/ised-isde\.canada\.ca\/"[^>]*><abbr [^>]*>ISED<\/abbr> Canada<\/a>/)
    }
    expect(published).not.toContain('data-unknown-acronym')
  })

  it('expands newer acronyms throughout the portfolio copy', () => {
    const markup = portfolioSlides
      .flatMap(project => [
        project.overviewMarkdown,
        ...project.screenshots.map(screenshot => screenshot.description ?? ''),
      ])
      .map(markdown => renderToStaticMarkup(
        <PortfolioMarkdown>{markdown}</PortfolioMarkdown>,
      ))
      .join('')

    for (const [acronym, expansion] of [
      ['GIFs', 'Graphics Interchange Format images'],
      ['HTML', 'Hypertext Markup Language'],
      ['ID', 'Identifier'],
      ['RFP', 'Request for Proposal'],
      ['WYSIWYG', 'What You See Is What You Get'],
    ]) {
      expect(markup).toContain(`<abbr title="${expansion}">${acronym}</abbr>`)
    }
    expect(markup).not.toContain('>LEGO</abbr>')
    expect(markup).not.toContain('>LOT</abbr>')
  })

  it('removes executable raw HTML', () => {
    const markup = renderToStaticMarkup(
      <PortfolioMarkdown>
        {'Safe <script>alert(1)</script><span onclick="alert(2)">copy</span>'}
      </PortfolioMarkdown>,
    )

    expect(markup).not.toContain('<script')
    expect(markup).not.toContain('onclick')
    expect(markup).toContain('Safe')
    expect(markup).toContain('copy')
  })
})
