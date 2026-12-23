import { createDesignControls, type DesignControl, type ResponsiveControls } from '@aaronmw/dev-panel'
import {
  designSizes,
  motionProperty,
  portfolioMotion,
  type MotionName,
} from '@/lib/portfolioTokens'
import {
  portfolioImagePalette,
  portfolioSurfaceColors,
} from '@/lib/portfolioPalette'
import { onePagerIntroTheme } from './themes'

function size(
  property: keyof typeof designSizes,
  label: string,
  min: number,
  max: number,
  step = 1,
): DesignControl {
  const [value, unit] = designSizes[property]
  return {
    kind: 'number',
    responsive: true,
    id: property.slice(2),
    property,
    label,
    default: value,
    unit,
    min,
    max,
    step,
  }
}

function heading(role: 'display' | 'section' | 'project', label: string) {
  return {
    id: `design-${role}`,
    label,
    fields: [
      size(`--portfolio-${role}-min`, 'Minimum size', 0.75, 5, 0.125),
      size(`--portfolio-${role}-fluid`, 'Viewport scale', 0.5, 10, 0.1),
      size(`--portfolio-${role}-max`, 'Maximum size', 1, 8, 0.125),
    ],
  }
}

function colour(
  property: `--${string}`,
  label: string,
  value: string,
): DesignControl {
  return {
    kind: 'color',
    responsive: true,
    id: property.slice(2),
    label,
    property,
    default: value,
  }
}

function timing(name: MotionName, label: string): DesignControl {
  const property = motionProperty(name)
  return {
    kind: 'number',
    responsive: true,
    id: property.slice(2),
    property,
    label,
    default: portfolioMotion[name],
    min: 0,
    max: 5000,
    step: 5,
    unit: 'ms',
  }
}

// Keep existing hero, section padding, gallery and media controls in their original
// stores. Their draft IDs and Copy changes keys already have established meanings.
export const designGroups = [
  {
    id: 'design-sizing',
    label: 'Sizing',
    fields: [
      size('--input-height', 'Logo and controls', 37, 95, 2),
      size('--portfolio-content-width', 'Content width', 32, 140),
      size('--one-pager-card-size', 'Project card size', 20, 95),
    ],
  },
  {
    id: 'avatar',
    label: 'Avatar',
    fields: [size('--avatar-diameter', 'Diameter', 1, 100)],
  },
  {
    id: 'design-spacing',
    label: 'Spacing',
    fields: [
      size('--portfolio-gutter-min', 'Minimum page gutter', 0, 60),
      size('--portfolio-gutter-fluid', 'Gutter viewport scale', 0, 10, 0.1),
      size('--portfolio-gutter-max', 'Maximum page gutter', 0, 160),
      size('--portfolio-project-gap', 'Caption to media', 0, 120),
    ],
  },
  {
    id: 'design-type',
    label: 'Body and heading styles',
    fields: [
      size('--portfolio-copy-size', 'Body size', 0.75, 2, 0.0625),
      size('--portfolio-copy-leading', 'Body line height', 1, 2.5, 0.05),
      size('--portfolio-bio-leading', 'Biography line height', 1, 2.5, 0.05),
      size('--portfolio-copy-weight', 'Body weight', 300, 700, 100),
      size('--portfolio-heading-weight', 'Heading weight', 300, 700, 100),
    ],
  },
  heading('display', 'Display heading'),
  heading('section', 'Section heading'),
  heading('project', 'Project heading'),
  // Use sRGB swatches for native inputs. Reset restores the exact OKLCH palette.
  {
    id: 'design-colours',
    label: 'Colours',
    fields: [
      colour('--portfolio-red-600', 'Accent', portfolioImagePalette.accent),
      colour(
        '--portfolio-surface-light',
        'Light surface',
        portfolioSurfaceColors.light,
      ),
      colour(
        '--portfolio-surface-dark',
        'Dark surface',
        portfolioSurfaceColors.dark,
      ),
      colour(
        '--portfolio-intro-dark',
        'Dark intro background',
        onePagerIntroTheme.text,
      ),
      colour(
        '--portfolio-text-light',
        'Light mode heading text',
        portfolioImagePalette.background,
      ),
      colour(
        '--portfolio-text-dark',
        'Dark mode heading text',
        portfolioImagePalette.text,
      ),
      colour('--portfolio-text-body-light', 'Light mode body text', '#44403b'),
      colour('--portfolio-text-body-dark', 'Dark mode body text', '#e7e5e4'),
      colour(
        '--portfolio-text-dimmed-light',
        'Light mode secondary text',
        onePagerIntroTheme.muted,
      ),
      colour(
        '--portfolio-text-dimmed-dark',
        'Dark mode secondary text',
        portfolioImagePalette.muted,
      ),
    ],
  },
  {
    id: 'design-motion',
    label: 'Motion',
    fields: [
      timing('feedback', 'Control feedback'),
      timing('link', 'Link colour'),
      timing('theme', 'Icon fade'),
      timing('state', 'State changes'),
      timing('menu', 'Projects menu'),
      timing('headerExit', 'Header exit'),
      timing('appearancePosition', 'Appearance control movement'),
      timing('cursorTravel', 'Demo cursor travel'),
      timing('cursorDissolve', 'Demo image fade'),
      timing('playbackTempo', 'Video speed change'),
      timing('gallery', 'Gallery movement'),
      timing('mosaicMediaReveal', 'Video poster fade'),
      timing('mediaPadding', 'Media padding'),
      timing('viewerTransform', 'Open and close project'),
      timing('viewerChrome', 'Viewer controls and drawers'),
      timing('viewerFade', 'Viewer fade'),
      timing('viewerSwipe', 'Slide swipe'),
      timing('viewerNavigation', 'Slide navigation'),
      timing('viewerZoom', 'Image zoom'),
      timing('dockMask', 'Reading edge fade'),
      timing('notesFade', 'Notes crossfade'),
      timing('galleryNotesExpand', 'Notes expansion'),
      timing('galleryNotesReveal', 'Notes reveal'),
      timing('regionReveal', 'Annotation highlight'),
      timing('playbackFlash', 'Playback indicator'),
      timing('playbackFlashReduced', 'Reduced motion playback indicator'),
      timing('snake', 'Loading indicator'),
    ],
  },
]

export function createPortfolioDesign(root: HTMLElement, responsive: ResponsiveControls) {
  // The intro palette and React-driven animations also consume the live CSS
  // values. Read the named inline tokens only, without a computed-style flush.
  const initial = designGroups.flatMap(group => group.fields.map(({ property }) =>
    [property, root.style.getPropertyValue(property)] as const))
  const design = createDesignControls({
    root,
    responsive,
    storagePrefix: 'portfolio.design.v1/',
    groups: designGroups,
  })
  // Share the registered field and its reset action with the avatar's Tune popup.
  const avatarFields = design.fields.find(group => group.id === 'design:avatar')!.fields
  const diameter = avatarFields[0]
  if (diameter.kind === 'number') {
    // Preserve a saved base diameter from before this was a responsive Design control.
    const oldKey = 'portfolio.one-pager.element-tuning.v1/' + JSON.stringify(['target', 'intro.avatar', 'base', 'diameter'])
    try {
      const storage = root.ownerDocument.defaultView?.localStorage
      const raw = storage?.getItem(oldKey)
      if (raw) {
        const saved = JSON.parse(raw)
        if (saved?.unit === diameter.unit && design.getChanges()['--avatar-diameter'] === undefined)
          diameter.set(saved.value)
        storage?.removeItem(oldKey)
      }
    } catch { /* Ignore malformed or unavailable drafts. */ }
  }
  return {
    ...design,
    avatarFields,
    preview() {
      const result: Record<string, string> = {}
      for (const [property, original] of initial) {
        const value = root.style.getPropertyValue(property)
        if (value && value !== original) result[property] = value
      }
      return result
    },
  }
}
