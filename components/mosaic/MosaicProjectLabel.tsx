import { cn } from '@/lib/cn'
import type { MosaicProject } from './types'
import styles from './Mosaic.module.css'

export function MosaicProjectLabel({
  project,
  summaryId,
  revealed,
}: {
  project: Pick<MosaicProject, 'title' | 'summary'>
  summaryId: string
  revealed?: boolean
}) {
  return (
    <span
      className={`${styles.label} absolute top-full left-0 w-full box-border grid gap-1.5 text-left pointer-events-none bg-linear-to-t from-black to-transparent`}
      data-revealed={revealed || undefined}
    >
      <span className={cn(styles.labelTitle, 'leading-[1.15] font-heading')}>
        {project.title.replace(/\u00ad/g, '')}
      </span>
      <span
        id={summaryId}
        className={cn(styles.labelSummary, 'leading-[1.4] text-balance')}
      >
        {project.summary}
      </span>
    </span>
  )
}
