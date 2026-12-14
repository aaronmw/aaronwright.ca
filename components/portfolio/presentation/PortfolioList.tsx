import { cn } from '@/lib/cn'
import type { ComponentProps } from 'react'
import { FiveByFive } from './FiveByFive'

export type PortfolioListVariant = 'bulleted' | 'divided'

// Numbered lists retain native counters, including nested and resumed lists.
export function PortfolioOrderedList({
  className,
  ...props
}: ComponentProps<'ol'>) {
  return (
    <ol {...props} className={cn('rich:mt-0 rich:mb-[1.2em]', className)} />
  )
}

// Divided rows distinguish independent statements without a marker gutter.
export function PortfolioList({
  className,
  variant = 'bulleted',
  ...props
}: ComponentProps<'ul'> & { variant?: PortfolioListVariant }) {
  return (
    <ul
      {...props}
      data-variant={variant}
      role="list"
      className={cn(
        'portfolio-list grid list-none ps-0 rich:mt-0 rich:mb-[1.2em]',
        variant === 'divided'
          ? 'gap-y-0 text-portfolio-text-dimmed'
          : 'gap-y-[0.25lh]',
        className,
      )}
    />
  )
}

export function PortfolioListItem({
  children,
  ...props
}: ComponentProps<'li'>) {
  return (
    <li {...props}>
      <span className="portfolio-list-bullet" aria-hidden="true">
        <FiveByFive variant="dot" />
      </span>
      <div className="min-w-0">{children}</div>
    </li>
  )
}
