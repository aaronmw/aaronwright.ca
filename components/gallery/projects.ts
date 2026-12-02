import { getPortfolioProject } from '@/lib/portfolio'
import { toMosaicMedia } from '@/lib/mosaic'
import { comparisonFrame } from '../mosaic/comparison'
import type { MosaicComparison, MosaicMedia, MosaicProject } from '../mosaic/types'
import { authoredGalleryNotes } from './notesPositions'
import { galleryNotesPosition } from '../mosaic/notesPresentation'
import { onePagerTheme } from '../one-pager/themes'

type RedesignSource = Pick<MosaicMedia, 'title' | 'phaseTitles'> & {
  before: Pick<MosaicMedia, 'id' | 'alt' | 'width' | 'height'>
  after: Pick<MosaicMedia, 'id' | 'alt' | 'width' | 'height'>
}

const redesigns: Partial<Record<string, RedesignSource>> = {
  loopio: {
    before: {
      id: 'loopio-legacy-workspace',
      width: 1280,
      height: 848,
      alt: 'Loopio’s legacy project workspace',
    },
    after: {
      id: 'loopio-dense-work',
      width: 1280,
      height: 976,
      alt: 'Loopio’s redesigned project workspace',
    },
  },
  freshbooks: {
    before: {
      id: 'freshbooks-early-client-overview',
      width: 2400,
      height: 1348,
      alt: 'FreshBooks’ classic invoice screen',
    },
    after: {
      id: 'freshbooks-early-client-activity',
      width: 3098,
      height: 2348,
      alt: 'FreshBooks’ modern invoice screen',
    },
  },
}

const extraIds: Record<string, Set<string>> = {
  'loopio': new Set(['loopio-shared-system']),
  'freshbooks': new Set(['freshbooks-shared-patterns']),
  'aarons-toolbox': new Set([
    'normalizer',
    'randomizer',
    'componentizer',
    'distributor',
    'selection-saver',
  ]),
}

/** Gallery owns these overrides; the original /work objects remain untouched. */
export function galleryProject(project: MosaicProject): MosaicProject {
  const authored = authoredGalleryNotes.projects[project.id]?.blurbPosition
  if (authored || project.blurbPosition?.horizontal === 'center') {
    project = {
      ...project,
      blurbPosition: galleryNotesPosition(authored ?? project.blurbPosition),
    }
  }
  const original = getPortfolioProject(project.slug)
  const extras = (original?.screenshots ?? [])
    .filter(image => extraIds[project.id]?.has(image.id))
    .map(image => ({ ...toMosaicMedia(image), description: image.description }))
  const redesign = redesigns[project.id]
  if (!redesign)
    return extras.length
      ? { ...project, media: [...project.media, ...extras] }
      : project
  const before = original!.screenshots.find(
    image => image.id === redesign.before.id,
  )!
  const after = original!.screenshots.find(
    image => image.id === redesign.after.id,
  )!
  const comparison: MosaicComparison = {
    before: {
      src: before.src,
      ...redesign.before,
      tint: onePagerTheme(project.id).tint100,
    },
    after: { src: after.src, ...redesign.after },
  }
  return {
    ...project,
    composition: {
      focal: { x: 0.5, y: 0.5 },
      target: { x: 0.5, y: 0.5 },
      zoom: 1,
    },
    comparisonBlurbs: {
      midpoint: project.longSummary ?? '',
      before: before.description?.trim() ?? '',
      after: after.description?.trim() ?? '',
    },
    media: [
      {
        id: `${project.id}-comparison`,
        slug: 'comparison',
        title: redesign.title,
        phaseTitles: redesign.phaseTitles,
        src: comparison.after.src,
        alt: `${project.title} before and after`,
        ...comparisonFrame(comparison),
        video: false,
        comparison,
      },
      ...extras,
    ],
  }
}
