'use client'

import { cn } from '@/lib/cn'
import {
  ImageComparison,
  type ImageComparisonProps,
} from '../comparison/ImageComparison'
import styles from './MosaicViewer.module.css'

/** Viewer sizing is an adapter concern; the comparison also works on its own. */
export function MosaicComparison(props: ImageComparisonProps) {
  return (
    <ImageComparison
      viewportControls={props.interactive}
      {...props}
      className={cn(props.interactive && styles.comparison, props.className)}
    />
  )
}
