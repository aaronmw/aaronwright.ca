import { cn } from '@/lib/cn'
import type { ButtonIcon } from '@aaronmw/dev-panel/element-tuning'
import { portfolioGlyph, type PortfolioIconName } from './actionFaces'
export type { PortfolioIconName } from './actionFaces'

const ICON_SIZE_CLASSES = {
  control: 'size-logo [--portfolio-icon-size:var(--portfolio-logo-size)]',
  keyboard: 'size-[10px] [--portfolio-icon-size:10px]',
  // Text-button slots follow their labels rather than the standalone controls.
  label: 'size-[1em] [--portfolio-icon-size:1em]',
} as const

export function PortfolioIcon({
  name,
  glyph,
  size = 'control',
  inline = false,
  className,
}: {
  name?: PortfolioIconName
  glyph?: ButtonIcon
  size?: keyof typeof ICON_SIZE_CLASSES
  inline?: boolean
  className?: string
}) {
  const icon = glyph ?? (name && portfolioGlyph(name))
  if (!icon) return null
  const family =
    icon.family === 'brands' || icon.family === 'kit'
      ? 'fa-' + icon.family
      : `fa-${icon.family} fa-${icon.weight}`
  // Icons within text inherit its size without the control slot's glyph scaling.
  if (inline) {
    return (
      <i
        data-portfolio-icon={name ?? icon.name}
        className={cn(family, `fa-${icon.name}`, className)}
        aria-hidden="true"
      />
    )
  }

  return (
    <span
      data-portfolio-icon={name ?? icon.name}
      className={cn(
        'inline-grid shrink-0 place-items-center',
        ICON_SIZE_CLASSES[size],
        className,
      )}
      aria-hidden="true"
    >
      <i className={`portfolio-icon-glyph ${family} fa-${icon.name}`} />
    </span>
  )
}
