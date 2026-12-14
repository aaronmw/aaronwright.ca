import type { ComponentProps } from 'react'
import { PortfolioButton } from '../portfolio/presentation/PortfolioControls'
import styles from './MosaicViewer.module.css'

/** The viewer supplies its palette and sizing to the shared action surface. */
export function MosaicViewerButton({ className = '', ...props }: ComponentProps<typeof PortfolioButton>) {
  return <PortfolioButton {...props} className={`${styles.button} ${className}`} />
}
