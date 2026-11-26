import type { ComparisonBlurbs, MosaicProject } from '../mosaic/types'

// Imported only by the development entry. Production never reads these drafts.
export const COMPARISON_DRAFT_KEY = 'portfolio.gallery.comparison-blurbs.v1'
type Drafts = Record<string, ComparisonBlurbs>

export function readComparisonDrafts(value: string | null): Drafts {
  try {
    const parsed = JSON.parse(value ?? 'null')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return {}
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, ComparisonBlurbs] => {
          const copy = entry[1] as ComparisonBlurbs | null
          return Boolean(
            copy &&
            ['midpoint', 'before', 'after'].every(
              key => typeof copy[key as keyof ComparisonBlurbs] === 'string',
            ),
          )
        },
      ),
    )
  } catch {
    return {}
  }
}

export function createComparisonDraftStore(
  projects: MosaicProject[],
  storageKey = COMPARISON_DRAFT_KEY,
) {
  let drafts: Drafts | undefined
  let snapshot = projects
  const listeners = new Set<() => void>()
  function apply(next: Drafts) {
    drafts = next
    snapshot = projects.map(project =>
      project.comparisonBlurbs && drafts![project.id]
        ? { ...project, comparisonBlurbs: drafts![project.id] }
        : project,
    )
  }
  function read() {
    try {
      apply(readComparisonDrafts(localStorage.getItem(storageKey)))
    } catch {
      apply({})
    }
  }
  return {
    getServerSnapshot: () => projects,
    getSnapshot() {
      if (!drafts) read()
      return snapshot
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      const storage = (event: StorageEvent) => {
        if (event.key !== storageKey && event.key !== null) return
        read()
        listener()
      }
      window.addEventListener('storage', storage)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', storage)
      }
    },
    change(id: string, copy: ComparisonBlurbs) {
      apply({ ...drafts, [id]: copy })
      try {
        localStorage.setItem(storageKey, JSON.stringify(drafts))
      } catch {
        /* Live editing still works without storage. */
      }
      listeners.forEach(listener => listener())
    },
  }
}
