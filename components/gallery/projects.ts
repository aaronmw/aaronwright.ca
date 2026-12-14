import { getPortfolioProject } from '@/lib/portfolio'
import { toMosaicMedia } from '@/lib/mosaic'
import { comparisonFrame } from '../mosaic/comparison'
import type { MosaicComparison, MosaicMedia, MosaicProject } from '../mosaic/types'
import { authoredGalleryNotes } from './notesPositions'
import { galleryNotesPosition } from '../mosaic/notesPresentation'
import { onePagerTheme } from '../one-pager/themes'

type RedesignImage = Pick<MosaicMedia, 'id' | 'alt' | 'width' | 'height'> & { src?: string }
type RedesignSource = Pick<MosaicMedia, 'title' | 'phaseTitles'> & {
  before: RedesignImage
  after: RedesignImage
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
      src: '/portfolio/freshbooks-case-study/classic-invoice-list.png',
      width: 2400,
      height: 2156,
      alt: 'FreshBooks Classic invoice list with currency totals and an invoice status legend',
    },
    after: {
      id: 'freshbooks-early-client-activity',
      src: '/portfolio/freshbooks-case-study/redesigned-invoice-list.png',
      width: 1549,
      height: 1794,
      alt: 'FreshBooks’ redesigned invoice list with payment totals and recently updated invoices',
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

function freshBooksCreationSlide({
  slug,
  title,
  alt,
  classicHeight,
  before,
  after,
  hover,
}: {
  slug: string
  title?: string
  alt: string
  classicHeight: number
  before: string
  after: string
  hover?: MosaicComparison['after']['hover']
}): MosaicMedia {
  const directory = '/portfolio/freshbooks-case-study'
  const comparison: MosaicComparison = {
    before: {
      width: 1440,
      height: classicHeight,
      src: `${directory}/classic-${slug}.png`,
      alt: before,
      tint: onePagerTheme('freshbooks').fill,
    },
    after: {
      width: 1440,
      height: 1080,
      src: `${directory}/redesigned-${slug}.png`,
      alt: after,
      hover,
    },
  }
  return {
    id: `freshbooks-${slug}`,
    slug,
    title,
    alt,
    src: comparison.after.src,
    ...comparisonFrame(comparison),
    video: false,
    comparison,
    comparisonBlurbs: { before: '', after: '', midpoint: '' },
  }
}

function freshBooksCreationSlides() {
  return [
    freshBooksCreationSlide({
      slug: 'new-invoice',
      alt: 'FreshBooks invoice creation before and after',
      classicHeight: 1080,
      before: 'FreshBooks Classic invoice form with separate client, payment and line item fields',
      after: 'Redesigned FreshBooks invoice with editing controls on the document and settings beside it',
      hover: {
        src: '/portfolio/freshbooks-case-study/redesigned-new-invoice-hover.png',
        // Figma’s invoice sheet, shifted left by the 240px of empty space removed beside the nav.
        region: { x: 259.47, y: 85.41, width: 653.118, height: 845.202 },
        cursor: { x: 46, y: 46, delaySeconds: 0, holdSeconds: 2, replaySeconds: 5 },
      },
    }),
    freshBooksCreationSlide({
      slug: 'new-client',
      title: 'New Client',
      alt: 'FreshBooks client creation before and after',
      classicHeight: 1335,
      before: 'FreshBooks Classic form with organization, contact and address fields stacked above Save',
      after: 'Redesigned FreshBooks client form with reminders, late fees and currency settings on the right',
    }),
    freshBooksCreationSlide({
      slug: 'new-expense',
      title: 'New Expense',
      alt: 'FreshBooks expense entry before and after',
      classicHeight: 1109,
      before: 'FreshBooks Classic expense entry form above the list of past expenses',
      after: 'Redesigned FreshBooks expense form shaped like a receipt, with a photo upload and settings on the right',
    }),
  ]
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
      tint: onePagerTheme(project.id).fill,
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
      ...(project.id === 'freshbooks' ? freshBooksCreationSlides() : []),
      ...extras,
    ],
  }
}
