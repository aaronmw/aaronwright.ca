import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { cn } from '@/lib/cn'
import {
  PortfolioList,
  PortfolioListItem,
} from '@/components/portfolio/presentation/PortfolioList'
import {
  PortfolioMarkdown,
  PortfolioParagraph,
  PortfolioTextLink,
} from '@/components/portfolio/presentation/PortfolioText'
import { VideoScrubber } from '@/components/portfolio/presentation/VideoScrubber'

it('keeps Markdown lists bulleted unless the caller opts into divided rows', () => {
  const original = renderToStaticMarkup(
    <PortfolioMarkdown>
      {'- First statement\n- Second statement'}
    </PortfolioMarkdown>,
  )
  expect(original).toContain('data-variant="bulleted"')
  expect(original.match(/class="portfolio-list-bullet"/g)).toHaveLength(2)
  expect(original).not.toContain('data-variant="divided"')
  const grid = renderToStaticMarkup(
    <PortfolioMarkdown listVariant="divided">
      {'- First statement'}
    </PortfolioMarkdown>,
  )
  expect(grid).toContain('data-variant="divided"')
})

it('keeps the default seek control treatment and makes buffering an explicit opt-in', () => {
  const props = {
    label: 'Seek through published video',
    currentTime: 25,
    duration: 100,
    onScrub: () => undefined,
  }
  const original = renderToStaticMarkup(<VideoScrubber {...props} />)
  expect(original).toContain('aria-label="Seek through published video"')
  expect(original).toContain('value="25"')
  expect(original).toContain('--portfolio-video-progress:25%')
  expect(original).toContain('focus-within:opacity-100')
  expect(original).toContain('group-hover/video:opacity-100')
  expect(original).not.toContain('data-video-buffered')
  const grid = renderToStaticMarkup(
    <VideoScrubber
      {...props}
      className="grid-seek"
      buffered={[{ start: 0, end: 80 }]}
    />,
  )
  expect(grid).toContain('class="grid-seek"')
  expect(grid).toContain('data-video-buffered="true"')
})

it('merges custom utility overrides without discarding typography, colour or breakpoints', () => {
  const classes = (value: string) => value.split(' ').sort()
  expect(
    classes(cn('gap-logo px-2 sm:gap-logo', 'gap-y-logo-half px-logo-half')),
  ).toEqual(classes('gap-logo sm:gap-logo px-logo-half gap-y-logo-half'))
  expect(classes(cn('gap-logo-half px-logo-half', 'gap-2 px-3'))).toEqual(
    classes('px-3 gap-2'),
  )
  expect(
    classes(
      cn(
        'text-copy font-copy text-portfolio-body',
        'text-project-heading font-heading',
      ),
    ),
  ).toEqual(classes('text-portfolio-body text-project-heading font-heading'))
})

it('renders authored and generated copy with the same paragraph, list and link treatments', () => {
  const authored = renderToStaticMarkup(
    <PortfolioParagraph>
      <PortfolioTextLink href="https://example.org">
        Read more
      </PortfolioTextLink>
    </PortfolioParagraph>,
  )
  const generated = renderToStaticMarkup(
    <PortfolioMarkdown>{'[Read more](https://example.org)'}</PortfolioMarkdown>,
  )
  expect(generated).toBe(authored)
  expect(generated).toContain('rich:mb-paragraph')
  expect(generated).toContain('target="_blank"')
  expect(generated).toContain('rel="noopener noreferrer"')
  const items = renderToStaticMarkup(
    <PortfolioList>
      <PortfolioListItem>First</PortfolioListItem>
    </PortfolioList>,
  )
  const list = renderToStaticMarkup(
    <PortfolioMarkdown>{'- First'}</PortfolioMarkdown>,
  )
  expect(list.replaceAll('\n', '')).toBe(items)
})
