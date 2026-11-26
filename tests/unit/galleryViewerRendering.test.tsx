import { renderToStaticMarkup } from 'react-dom/server'
import type { LightboxExternalProps } from 'yet-another-react-lightbox'
import { beforeEach, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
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
) {
  renderToStaticMarkup(
    <MosaicViewer
      project={loopio}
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
