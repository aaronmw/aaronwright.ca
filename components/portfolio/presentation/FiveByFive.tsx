import { cn } from '@/lib/cn'
import type { CSSProperties } from 'react'

// Trace the outside of each connected region on the original five-cell grid.
const FILLED_PATHS = {
  logo: 'M0 0H1V4H2V3H3V4H4V0H5V5H0Z M2 1H3V2H2Z',
  center: 'M1 1H4V4H1Z',
  dot: 'M2 2H3V3H2Z',
} as const

export type FiveByFiveVariant = keyof typeof FILLED_PATHS | 'outline' | 'snake'

function Perimeter({ cells, snake }: { cells: number; snake: boolean }) {
  if (!(cells > 0)) return null
  if (cells === 1) return <rect width="1" height="1" />

  // The stroke runs through the cell centres. Square caps fill both end cells.
  const perimeter = 16
  const length = cells - 1
  return (
    <path
      d="M0.5 0.5H4.5V4.5H0.5Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="square"
      strokeDasharray={cells < perimeter ? `${length} ${perimeter - length}` : undefined}
      strokeDashoffset={snake ? length : undefined}
      className={snake ? 'motion-safe:animate-portfolio-snake' : undefined}
    />
  )
}

export function FiveByFive({
  variant,
  cellSize = 'var(--logo-stroke-width)',
  visibleCellCount = 16,
  className,
  style,
}: {
  variant: FiveByFiveVariant
  cellSize?: string
  visibleCellCount?: number
  className?: string
  style?: CSSProperties
}) {
  const size = `calc(5 * ${cellSize})`
  return (
    <svg
      data-five-by-five={variant}
      className={cn('inline-block shrink-0', className)}
      style={{ width: size, height: size, ...style }}
      viewBox="0 0 5 5"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {variant === 'outline' || variant === 'snake' ? (
        <Perimeter
          cells={variant === 'snake' ? 6 : Math.min(16, Math.ceil(visibleCellCount))}
          snake={variant === 'snake'}
        />
      ) : (
        <path d={FILLED_PATHS[variant]} />
      )}
    </svg>
  )
}
