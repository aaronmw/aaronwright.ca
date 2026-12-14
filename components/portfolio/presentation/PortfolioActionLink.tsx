import { cn } from '@/lib/cn'
import type { ComponentProps, ReactNode } from 'react'
import type { ButtonFace } from '@aaronmw/dev-panel/element-tuning'
import { authoredFace, type PortfolioIconName } from './actionFaces'
import { PortfolioButtonFace, faceAttributes } from './PortfolioButtonFace'
import styles from './PortfolioActionLink.module.css'

type PortfolioActionLinkProps = Omit<ComponentProps<'a'>, 'target' | 'rel'> & {
  href: string
  face?: ButtonFace | null
  labelEditor?: ReactNode
  children: string
  variant?: 'filled' | 'unfilled'
  tone?: 'accent' | 'linkedin' | 'figma'
  leadingIcon?: PortfolioIconName
  trailingIcon?: PortfolioIconName
  external?: boolean
  compact?: boolean
  count?: number
}

/** Navigation actions share geometry; their destinations own the tone. */
export function PortfolioActionLink({
  variant = 'filled',
  tone = 'accent',
  leadingIcon,
  trailingIcon,
  external = false,
  compact = false,
  count,
  children,
  face,
  labelEditor,
  href,
  className,
  ...props
}: PortfolioActionLinkProps) {
  const current = face ?? authoredFace(true, leadingIcon, trailingIcon)
  const appearance = faceAttributes(current, children, cn(
    styles.action, styles[variant], compact && styles.compact,
    'box-border flex h-(--action-height) min-w-0 shrink-0 border-0 text-left text-[16px] leading-tight font-heading no-underline',
    className,
  ))
  const content = (
    <PortfolioButtonFace face={current} label={children} labelEditor={labelEditor}
      leftName={leadingIcon} rightName={trailingIcon}>
      {children}
      {count !== undefined && <> <span className={cn(styles.countBadge, 'grid place-items-center leading-normal tabular-nums')}>{count}</span></>}
    </PortfolioButtonFace>
  )
  if (labelEditor) {
    return <span {...props} {...appearance} data-tone={tone}>{content}</span>
  }
  return (
    <a href={href} {...props} {...appearance} data-tone={tone} target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}>
      {content}
      {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </a>
  )
}
