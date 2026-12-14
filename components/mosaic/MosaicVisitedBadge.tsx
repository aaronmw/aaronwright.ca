import { cn } from '@/lib/cn'
import { PageText } from '../one-pager/PageCopy'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faEye } from '@fortawesome/free-solid-svg-icons'
import styles from './Mosaic.module.css'

export function MosaicVisitedBadge({ id }: { id: string }) {
  return (
    <span
      id={id}
      className={cn(styles.visitedBadge, 'pointer-events-none absolute top-0 right-0 inline-flex items-center p-0 text-[14px] leading-none whitespace-nowrap')}
    >
      <span
        className={cn(styles.visitedIcon, 'grid shrink-0 place-items-center')}
        aria-hidden="true"
      >
        <FontAwesomeIcon icon={faEye} />
      </span>
      <span className={cn(styles.visitedLabel, 'text-left')}><PageText field="viewed" /></span>
    </span>
  )
}
