import { PortfolioActionLink } from './PortfolioActionLink'
import { ProjectNarrative } from './PortfolioText'

import { portfolioIdentity } from '@/lib/portfolioIdentity'
import styles from './PortfolioAboutContent.module.css'

export function PortfolioAboutName({
  as: Tag = 'span',
  className = '',
}: {
  as?: 'span' | 'h1'
  className?: string
}) {
  return (
    <Tag className={`${styles.name} ${className}`}>
      {portfolioIdentity.name}
    </Tag>
  )
}

export function PortfolioProfessionalTitle({
  className = '',
}: {
  className?: string
}) {
  return (
    <span className={`${styles.role} ${className}`}>
      {portfolioIdentity.role[0]} &amp; <span>{portfolioIdentity.role[1]}</span>
    </span>
  )
}

export function PortfolioAboutHeadline({
  as: Tag = 'h1',
  className = '',
  headline = portfolioIdentity.headline,
  purpose = portfolioIdentity.purpose,
}: {
  as?: 'h1' | 'p'
  className?: string
  headline?: string
  purpose?: string
}) {
  return (
    <Tag className={`${styles.headline} ${className}`}>
      <span>{headline}</span> <span className={styles.accent}>{purpose}</span>
    </Tag>
  )
}

export function PortfolioBiography({
  markdown,
  children,
}: {
  markdown: string
  children?: React.ReactNode
}) {
  return (
    <div className={styles.biography}>
      <ProjectNarrative
        narrative={{ sourceId: 'about:overview', bodyMarkdown: markdown }}
      />
      {children}
    </div>
  )
}

export function PortfolioAboutLinks({
  compact = false,
}: {
  compact?: boolean
}) {
  return (
    <>
      <PortfolioActionLink
        compact={compact}
        href="https://www.linkedin.com/in/aaron-m-wright"
        variant="unfilled"
        tone="linkedin"
        leadingIcon="linkedin"
        external
      >
        LinkedIn
      </PortfolioActionLink>
      <PortfolioActionLink
        compact={compact}
        href="https://www.figma.com/@aaronmw"
        variant="unfilled"
        tone="figma"
        leadingIcon="figma"
        external
      >
        Figma Community
      </PortfolioActionLink>
      <PortfolioActionLink
        compact={compact}
        href="mailto:aaron@aaronwright.ca"
        variant="unfilled"
        leadingIcon="email"
      >
        Email me
      </PortfolioActionLink>
    </>
  )
}
