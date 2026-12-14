import { cn } from '@/lib/cn'
import type { ComponentProps } from 'react'
import { PortfolioButton } from '../portfolio/presentation/PortfolioControls'
import styles from './MosaicViewer.module.css'

/** The viewer supplies its palette and sizing to the shared action surface. */
export function MosaicViewerButton({
  className = '',
  ...props
}: ComponentProps<typeof PortfolioButton>) {
  return (
    <PortfolioButton
      {...props}
      className={cn(
        styles.button,
        'h-control w-max min-w-control shrink-0 cursor-pointer border-0 font-heading',
        className,
      )}
    />
  )
}
