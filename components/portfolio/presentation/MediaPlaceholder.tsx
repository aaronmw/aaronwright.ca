import { FiveByFive } from './FiveByFive'
import { cn } from '@/lib/cn'

/** Only paint inside the existing media slot, including tiny filmstrip frames. */
export function MediaPlaceholder({ active = true, overlay = false }: { active?: boolean; overlay?: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-media-placeholder=""
      className={cn(
        'pointer-events-none absolute inset-0 grid place-items-center [container-type:size]',
        overlay ? 'text-(--media-overlay-ink)' : 'bg-portfolio-shaded text-portfolio-text',
      )}
    >
      {active && <FiveByFive variant="snake" cellSize="min(var(--logo-stroke-width), 6cqi, 6cqb)" />}
    </span>
  )
}
