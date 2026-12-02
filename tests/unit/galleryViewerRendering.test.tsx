import { isValidElement } from 'react'
import type { ImageComparisonProps } from '@/components/comparison/ImageComparison'
import { gsap } from '@/components/mosaic/motion'
import { renderToStaticMarkup } from 'react-dom/server'
import type { LightboxExternalProps } from 'yet-another-react-lightbox'
import { beforeEach, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
import { onePagerProjects } from '@/components/one-pager/projects'
import { readMosaicLocation } from '@/components/mosaic/routing'
import { MosaicViewerLoader } from '@/components/mosaic/MosaicViewerLoader'
import type { NotesPresentation } from '@/components/mosaic/notesPresentation'

const observed = vi.hoisted(() => ({
  props: null as LightboxExternalProps | null,
  prepareClose: undefined as unknown,
  reduced: false,
}))
vi.mock('@/lib/mosaicFonts', () => ({ mosaicFont: { className: 'test-font' } }))
vi.mock('@/components/mosaic/useMosaicOriginPoster', () => ({
  useMosaicOriginPoster: () => null,
}))
vi.mock('@/components/mosaic/useMosaicViewerTransition', () => ({
  useMosaicViewerTransition: (_props: unknown, prepare: unknown) => {
    observed.prepareClose = prepare
    return {
      controller: { current: null },
      phase: 'open',
      reducedMotion: observed.reduced,
      beginOpen: () => {},
      handleView: () => {},
      requestClose: () => {},
    }
  },
}))
vi.mock('yet-another-react-lightbox', async importOriginal => ({
  ...(await importOriginal<typeof import('yet-another-react-lightbox')>()),
  default: (props: LightboxExternalProps) => {
    observed.props = props
    return null
  },
}))
import { MosaicViewer } from '@/components/mosaic/MosaicViewer'

const loopio = galleryProject(
  mosaicProjects.find(project => project.id === 'loopio')!,
)
beforeEach(() => {
  observed.props = null
  observed.reduced = false
})

function viewer(
  index: number,
  projectSlides = true,
  open = true,
  notesPresentation?: NotesPresentation,
  project = loopio,
) {
  renderToStaticMarkup(
    <MosaicViewer
      project={project}
      index={index}
      projectSlides={projectSlides}
      notesPresentation={notesPresentation}
      open={open}
      origin={null}
      onIndexChange={() => {}}
      onRequestClose={() => {}}
      onExited={() => {}}
    />,
  )
  return observed.props!
}

it.each([
  ['freshbooks', '#0f75dd', '#ffffff'],
  ['radio-app', '#c8a96a', '#0c0a09'],
])(
  'uses the %s project palette when loading and opening without a card origin',
  (id, fill, ink) => {
    const { project } = readMosaicLocation(
      `/work/${id}`,
      onePagerProjects(mosaicProjects),
    )!
    const markup = renderToStaticMarkup(
      <MosaicViewerLoader
        project={project}
        index={0}
        origin={null}
        open
        onIndexChange={() => {}}
        onRequestClose={() => {}}
        onExited={() => {}}
      />,
    )
    expect(markup).toContain(`--portfolio-accent-decoration:${fill}`)
    for (const open of [true, false]) {
      const props = viewer(0, true, open, 'gallery', project)
      expect(props.portal?.container?.style).toMatchObject({
        '--portfolio-accent-decoration': fill,
        '--portfolio-on-accent': ink,
      })
      if (project.media[0].video && open) {
        const footer = props.render!.slideFooter!({ slide: props.slides![0] })
        const controls = renderToStaticMarkup(footer)
        expect(controls).toContain(
          `aria-label="Seek through ${project.media[0].alt}"`,
        )
        expect(controls).toContain('bg-portfolio-accent-decoration')
      }
    }
    expect(viewer(0).portal?.container?.style).toBeUndefined()
  },
)

it.each([0, 1])(
  'renders comparisons by slide identity with slide %i active',
  index => {
    const props = viewer(index)
    const pair = props.render!.slide!({
      slide: props.slides![0],
      offset: -index,
      rect: { width: 1000, height: 700 },
    })
    const image = props.render!.slide!({
      slide: props.slides![1],
      offset: 1 - index,
      rect: { width: 1000, height: 700 },
    })
    expect(renderToStaticMarkup(pair)).toContain('data-image-comparison')
    expect(image).toBeUndefined() // YARL owns the ordinary image renderer.
    expect(props.carousel?.preload).toBe(1)
    expect(props.controller?.disableSwipeNavigation).toBe(false)
    expect(observed.prepareClose).toBeUndefined() // Snapshot the visible split, with no midpoint pre-animation.
  },
)

it.each([
  { seconds: 2.5, reduce: false, animated: true },
  { seconds: 0, reduce: false, animated: false },
  { seconds: 2.5, reduce: true, animated: false },
])('opens a docked comparison to Before with duration $seconds and reduced motion $reduce', ({ seconds, reduce, animated }) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }))
  const kill = vi.fn()
  const tween = vi.spyOn(gsap, 'to').mockReturnValue({ kill } as unknown as gsap.core.Tween)
  try {
    renderToStaticMarkup(
      <MosaicViewer project={loopio} index={0} open origin={null} dockedDetails
        openingRevealSeconds={seconds} onIndexChange={() => {}} onRequestClose={() => {}} onExited={() => {}} />
    )
    const props = observed.props!
    const slide = props.render!.slide!({ slide: props.slides![0], offset: 0, rect: { width: 800, height: 600 } })
    if (!isValidElement<ImageComparisonProps>(slide)) throw new Error('Expected a comparison')
    expect(slide.props.disabled).toBe(false)
    expect(slide.props.onInteractiveReady).toBeTypeOf('function')
    slide.props.onInteractiveReady!()
    slide.props.onInteractiveReady!()
    if (animated) {
      expect(tween).toHaveBeenCalledTimes(1)
      expect(tween).toHaveBeenCalledWith({ value: 50 }, expect.objectContaining({
        value: 100, duration: seconds, ease: 'power2.inOut',
      }))
      slide.props.onGrab!()
      expect(kill).toHaveBeenCalledOnce()
    } else {
      expect(tween).not.toHaveBeenCalled()
    }
  } finally {
    tween.mockRestore()
    vi.unstubAllGlobals()
  }
})

it('preserves the old single-slide defaults unless explicitly enabled', () => {
  const props = viewer(0, false)
  expect(props.carousel?.preload).toBe(0)
  expect(props.controller?.disableSwipeNavigation).toBe(true)
  expect(observed.prepareClose).toBeTypeOf('function')
})

it('blocks pointer navigation during a closing handoff and removes animated travel under reduced motion', () => {
  expect(viewer(1, true, false).controller?.disableSwipeNavigation).toBe(true)
  observed.reduced = true
  const props = viewer(1)
  expect(props.animation?.navigation).toBe(0)
  expect(props.animation?.swipe).toBe(0)
})

it.each([true, false])(
  'keeps Gallery Notes mounted for their exit, independently of slide navigation=%s',
  projectSlides => {
    const props = viewer(0, projectSlides, false, 'gallery')
    expect(observed.prepareClose).toBeTypeOf('function')
    const markup = renderToStaticMarkup(props.render!.controls!())
    expect(markup).toContain('data-notes="gallery"')
    expect(markup).toContain('data-visible="true"')
    expect(markup).toContain('disabled=""')
    expect(markup).toContain('inert=""')
    const work = viewer(0, false, false)
    expect(renderToStaticMarkup(work.render!.controls!())).not.toContain(
      'data-visible="true"',
    )
  },
)
