import { pageCopy, pageCopyKey } from '../../one-pager/pageCopyFields'
import { PageText, PageAction } from '../../one-pager/PageCopy'
import { useTuningTarget } from '../../one-pager/tuningTargets'
import { PortfolioActionLink } from './PortfolioActionLink'
import { ProjectNarrative } from './PortfolioText'

import { portfolioIdentity } from '@/lib/portfolioIdentity'
import styles from './PortfolioAboutContent.module.css'

export function PortfolioAboutName({
  as: Tag = 'span',
  editable = true,
  className = '',
}: {
  as?: 'span' | 'h1'
  editable?: boolean
  className?: string
}) {
  return (
    <Tag {...useTuningTarget(pageCopyKey('name'))} className={`${styles.name} ${className}`}>
      <PageText field="name" editable={editable} />
    </Tag>
  )
}

export function PortfolioProfessionalTitle({
  editable = true,
  className = '',
}: {
  className?: string
  editable?: boolean
}) {
  return (
    <span {...useTuningTarget(pageCopyKey('role'))} className={`${styles.role} ${className}`}>
      <PageText field="role" editable={editable}>{value => {
        const divider = value.indexOf(' & ')
        return divider < 0 ? value : (
          <>{value.slice(0, divider + 3)}<span className={styles.roleContinuation} data-copy-continuation="">{value.slice(divider + 3)}</span></>
        )
      }}</PageText>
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
  editor,
  children,
}: {
  markdown: string
  editor?: (preview: React.ReactNode) => React.ReactNode
  children?: React.ReactNode
}) {
  const preview = <ProjectNarrative narrative={{ sourceId: 'about:overview', bodyMarkdown: markdown }} />
  return (
    <div className={styles.biography}>
      {editor ? editor(preview) : preview}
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
    <div className={styles.links}>
      {contactLinks.map(({ field, ...link }) => (
        <PageAction key={field} id={pageCopyKey(field)} source={pageCopy[field]}>
          {(label, events, face, labelEditor) => (
            <PortfolioActionLink face={face} labelEditor={labelEditor} {...link} {...events} compact={compact} variant="unfilled">
              {label}
            </PortfolioActionLink>
          )}
        </PageAction>
      ))}
    </div>
  )
}

const contactLinks = [
  { field: 'linkedIn', href: 'https://www.linkedin.com/in/aaron-m-wright', tone: 'linkedin', leadingIcon: 'linkedin', external: true },
  { field: 'figma', href: 'https://www.figma.com/@aaronmw', tone: 'figma', leadingIcon: 'figma', external: true },
  { field: 'email', href: 'mailto:aaron@aaronwright.ca', leadingIcon: 'email' },
] as const
