'use client'

import {
  memo,
  type ComponentProps,
  type AnchorHTMLAttributes,
  type HTMLAttributes,
} from 'react'
import { cn } from '@/lib/cn'
import ReactMarkdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import type { Components } from 'react-markdown'
import { rehypePortfolioAcronyms } from '@/lib/portfolioAcronyms'
import type { ResolvedProjectNarrative } from '../domain/narrative'
import {
  PortfolioList,
  PortfolioListItem,
  PortfolioOrderedList,
  type PortfolioListVariant,
} from './PortfolioList'

type MarkdownLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  node?: unknown
}
type MarkdownHeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  node?: unknown
}
type MarkdownHeadingTag = 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

const PORTFOLIO_MARKDOWN_SCHEMA = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'abbr'],
  attributes: {
    ...defaultSchema.attributes,
    abbr: [...(defaultSchema.attributes?.abbr ?? []), 'title'],
  },
}
export const portfolioMarkdownPlugins = {
  remarkPlugins: [remarkGfm],
  rehypePlugins: [
    rehypeRaw,
    [rehypeSanitize, PORTFOLIO_MARKDOWN_SCHEMA],
    rehypePortfolioAcronyms,
  ],
} satisfies ComponentProps<typeof ReactMarkdown>

// Captions and the hero inherit their own rhythm. Long-form copy opts into
// paragraph spacing and link treatments through the rich-text variant.
export function PortfolioParagraph({
  className,
  ...props
}: ComponentProps<'p'>) {
  return (
    <p
      {...props}
      className={cn('rich:mt-0 rich:mb-paragraph rich:last:mb-0', className)}
    />
  )
}

export function PortfolioQuote({
  className,
  ...props
}: ComponentProps<'blockquote'>) {
  return (
    <blockquote
      {...props}
      className={cn(
        'rich:border-portfolio-accent-decoration rich:text-portfolio-text',
        className,
      )}
    />
  )
}

export function PortfolioCode({ className, ...props }: ComponentProps<'code'>) {
  return (
    <code
      {...props}
      className={cn(
        'rich:before:content-none rich:after:content-none',
        className,
      )}
    />
  )
}

export function PortfolioEmphasis({
  className,
  ...props
}: ComponentProps<'em'>) {
  return <em {...props} className={cn('italic', className)} />
}

const inlineElements = {
  code({ node: _node, ...props }) {
    return <PortfolioCode {...props} />
  },
  em({ node: _node, ...props }) {
    return <PortfolioEmphasis {...props} />
  },
} satisfies Components

const INLINE_MARKDOWN_COMPONENTS = {
  ...inlineElements,
  p({ children }) {
    return <>{children}</>
  },
} satisfies Components

const PORTFOLIO_MARKDOWN_COMPONENTS = {
  ...inlineElements,
  a: PortfolioTextLink,
  p({ node: _node, ...props }) {
    return <PortfolioParagraph {...props} />
  },
  blockquote({ node: _node, ...props }) {
    return <PortfolioQuote {...props} />
  },
  ol({ node: _node, ...props }) {
    return <PortfolioOrderedList {...props} />
  },
  ul({ node: _node, ...props }) {
    return <PortfolioList {...props} />
  },
  li({ node: _node, ...props }) {
    return <PortfolioListItem {...props} />
  },
  h1: createMarkdownHeading('h2'),
  h2: createMarkdownHeading('h3'),
  h3: createMarkdownHeading('h4'),
  h4: createMarkdownHeading('h5'),
  h5: createMarkdownHeading('h6'),
  h6: createMarkdownHeading('h6'),
} satisfies Components

const DIVIDED_MARKDOWN_COMPONENTS = {
  ...PORTFOLIO_MARKDOWN_COMPONENTS,
  ul({ node: _node, ...props }) {
    return <PortfolioList {...props} variant="divided" />
  },
} satisfies Components

export const ProjectNarrative = memo(function ProjectNarrative({
  narrative,
  listVariant,
}: {
  narrative: ResolvedProjectNarrative
  listVariant?: PortfolioListVariant
}) {
  return (
    <div>
      <NarrativeContent narrative={narrative} listVariant={listVariant} />
    </div>
  )
})

function NarrativeContent({
  narrative,
  className,
  listVariant,
}: {
  narrative: ResolvedProjectNarrative
  className?: string
  listVariant?: PortfolioListVariant
}) {
  return (
    <div
      data-portfolio-selectable-text
      className={cn('min-w-0 pb-2', className)}
    >
      <div data-portfolio-slide-narrative-content>
        {narrative.titleMarkdown ? (
          <h1 className="mb-[1lh] font-heading">
            <PortfolioInlineMarkdown>
              {narrative.titleMarkdown}
            </PortfolioInlineMarkdown>
          </h1>
        ) : null}
        <div className="portfolio-markdown prose max-w-none font-copy">
          <PortfolioMarkdown listVariant={listVariant}>
            {narrative.bodyMarkdown}
          </PortfolioMarkdown>
        </div>
      </div>
    </div>
  )
}

function isExternalSiteHref(href?: string) {
  if (!href) return false
  try {
    const url = new URL(href, 'https://aaronwright.ca')
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname !== 'aaronwright.ca' &&
      url.hostname !== 'www.aaronwright.ca'
    )
  } catch {
    return false
  }
}

export function PortfolioTextLink({
  className,
  href,
  children,
  node: _node,
  ...props
}: MarkdownLinkProps) {
  const external = isExternalSiteHref(href)
  return (
    <a
      {...props}
      href={href}
      className={cn(
        'rich:font-heading rich:text-portfolio-accent rich:underline rich:decoration-current rich:decoration-[0.12em] rich:underline-offset-[0.3em]',
        'rich:transition-[color] rich:duration-(--portfolio-motion-link) rich:ease-[ease-out] rich:hover:text-portfolio-text rich:focus-visible:text-portfolio-text rich:motion-reduce:transition-none',
        className,
      )}
      target={external ? '_blank' : props.target}
      rel={external ? 'noopener noreferrer' : props.rel}
    >
      {children}
    </a>
  )
}

function createMarkdownHeading(Tag: MarkdownHeadingTag) {
  function MarkdownHeading({
    node: _node,
    className,
    ...props
  }: MarkdownHeadingProps) {
    return (
      <Tag
        {...props}
        className={cn(
          'prose-heading:mt-[2lh] prose-heading:mb-[1lh] prose-heading:font-heading',
          className,
        )}
      />
    )
  }
  return MarkdownHeading
}

// Opening a viewer or changing the visible cards leaves the copy unchanged.
// Keep the Markdown and HTML parsing pipeline out of those renders.
export const PortfolioMarkdown = memo(function PortfolioMarkdown({
  children,
  listVariant = 'bulleted',
}: {
  children: string
  listVariant?: PortfolioListVariant
}) {
  return (
    <ReactMarkdown
      {...portfolioMarkdownPlugins}
      components={
        listVariant === 'divided'
          ? DIVIDED_MARKDOWN_COMPONENTS
          : PORTFOLIO_MARKDOWN_COMPONENTS
      }
    >
      {children}
    </ReactMarkdown>
  )
})

export const PortfolioInlineMarkdown = memo(function PortfolioInlineMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      {...portfolioMarkdownPlugins}
      allowedElements={[
        'p',
        'strong',
        'em',
        'code',
        'br',
        'del',
        'abbr',
        'mark',
      ]}
      unwrapDisallowed
      components={INLINE_MARKDOWN_COMPONENTS}
    >
      {children}
    </ReactMarkdown>
  )
})
