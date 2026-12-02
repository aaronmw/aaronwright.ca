import type { ComparisonState, MosaicProjectCopy } from './types'

export { comparisonFrame } from '../comparison/types'

export const comparisonSides = ['before', 'after'] as const

export function comparisonSide(value: number, previous: ComparisonState = 'before') {
  if (value === 50) return previous === 'after' ? 'after' : 'before'
  return value > 50 ? 'before' : 'after'
}

export function comparisonState(
  before: number,
  previous: ComparisonState = 'midpoint',
): ComparisonState {
  if (before >= 70) return 'before'
  if (before <= 30) return 'after'
  if (previous === 'before' && before >= 67) return 'before'
  if (previous === 'after' && before <= 33) return 'after'
  return 'midpoint'
}

export function comparisonBlurb(
  project: Pick<MosaicProjectCopy, 'longSummary' | 'comparisonBlurbs'>,
  state: ComparisonState,
) {
  return project.comparisonBlurbs?.[state]?.trim() || project.longSummary || ''
}

export function serializeComparisonBlurbs(
  project: Pick<MosaicProjectCopy, 'comparisonBlurbs'> & { id: string },
) {
  return JSON.stringify(
    {
      projects: {
        [project.id]: { comparisonBlurbs: project.comparisonBlurbs },
      },
    },
    null,
    2,
  )
}

/** Abortable preparation: commit midpoint, then allow React to paint before snapshotting. */
export function resetComparison(
  value: number,
  change: (value: number) => void,
  signal: AbortSignal,
  reducedMotion: boolean,
): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) {
      resolve()
      return
    }
    let frame = 0
    const done = () => {
      cancelAnimationFrame(frame)
      signal.removeEventListener('abort', done)
      resolve()
    }
    signal.addEventListener('abort', done, { once: true })
    if (reducedMotion || value === 50) {
      change(50)
      frame = requestAnimationFrame(done)
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      if (signal.aborted) {
        done()
        return
      }
      const progress = Math.min(1, (now - start) / 180)
      change(value + (50 - value) * (1 - (1 - progress) ** 3))
      frame = requestAnimationFrame(progress === 1 ? done : tick)
    }
    frame = requestAnimationFrame(tick)
  })
}
