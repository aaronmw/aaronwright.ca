import { isValidElement, useContext } from 'react'
import { ProjectViewerLayoutContext } from '@/components/mosaic/projectViewerLayoutPlugin'
import type { ImageComparisonProps } from '@/components/comparison/ImageComparison'
import { gsap, sweepRevealEase } from '@/components/mosaic/motion'
import { renderToStaticMarkup } from 'react-dom/server'
import type { LightboxExternalProps } from 'yet-another-react-lightbox'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import Video from 'yet-another-react-lightbox/plugins/video'
import { MosaicZoomImage } from '@/components/mosaic/MosaicZoomImage'
import { MosaicScrollingImage } from '@/components/mosaic/MosaicScrollingImage'
import { beforeEach, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
import { onePagerProjects } from '@/components/one-pager/projects'
import { readMosaicLocation } from '@/components/mosaic/routing'
import { MosaicViewerLoader } from '@/components/mosaic/MosaicViewerLoader'
import navigationLayout from '@/components/mosaic/SlideNavigationLayout.module.css'
import viewerStyles from '@/components/mosaic/MosaicViewer.module.css'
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
  default: function MockLightbox(props: LightboxExternalProps) {
    observed.props = props
    const layout = useContext(ProjectViewerLayoutContext)
    return <>{layout?.controls}{layout?.filmstrip}</>
  },
}))
import { MosaicViewer } from '@/components/mosaic/MosaicViewer'

const loopio = galleryProject(
  mosaicProjects.find(project => project.id === 'loopio')!,
)
it.each([-50, 50])('continues the incoming divider velocity of %i percentage points per second', velocity => {
  const start = 40
  const ease = sweepRevealEase(start, velocity, 1)
  const position = (t: number) => start + (100 - start) * ease(t)
  expect(position(0)).toBe(start)
  const initialVelocity = (position(0.001) - start) / 0.001
  expect(Math.abs(initialVelocity - velocity)).toBeLessThan(10)
  expect(position(1)).toBeCloseTo(100)
})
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
        expect(controls).toContain('--viewer-action-fill')
      }
    }
    expect(viewer(0).portal?.container?.style).toBeUndefined()
  },
)

it.each([0, 1])(
  'keeps the Loopio comparison and scrolling documentation distinct with slide %i active',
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
    expect(props.slides![0].type).toBe('comparison')
    expect(props.plugins).toEqual([Zoom, Video])
    expect(props.slides![1].type).toBe('scrolling-image')
    if (!isValidElement<React.ComponentProps<typeof MosaicScrollingImage>>(image)) throw new Error('Expected a scrolling image')
    expect(image.type).toBe(MosaicScrollingImage)
    expect(image.props.image).toMatchObject({ width: 1400, height: 6670, src: loopio.media[1].src })
    expect(image.props.offset).toBe(1 - index)
    expect(image.props.disabled).toBe(index !== 1)
    expect(props.controller?.touchAction).toBe(index === 1 ? 'pan-y' : 'none')
    expect(props.carousel?.preload).toBe(1)
    expect(props.controller?.disableSwipeNavigation).toBe(false)
    expect(observed.prepareClose).toBeUndefined() // Snapshot the visible split, with no midpoint pre-animation.
  },
)

it('keeps fullscreen available on the scrolling slide in the docked Loopio viewer', () => {
  const { project } = readMosaicLocation('/work/loopio', onePagerProjects(mosaicProjects))!
  renderToStaticMarkup(
    <MosaicViewer project={project} index={1} open origin={null} dockedDetails projectSlides
      onIndexChange={() => {}} onRequestClose={() => {}} onExited={() => {}} />,
  )
  const props = observed.props!
  const image = props.render!.slide!({
    slide: props.slides![1], offset: 0, rect: { width: 1000, height: 700 },
  })
  if (!isValidElement<React.ComponentProps<typeof MosaicScrollingImage>>(image)) throw new Error('Expected a scrolling image')
  expect(image.type).toBe(MosaicScrollingImage)
  expect(image.props.onOpen).toBeTypeOf('function')
  expect(image.props.open).toBe(true)
})

it('keeps ordinary image zoom unless the author opts into scrolling', () => {
  const project = { ...loopio, media: [{ ...loopio.media[1], imageLayout: undefined }] }
  const props = viewer(0, true, true, 'gallery', project)
  const image = props.render!.slide!({
    slide: props.slides![0], offset: 0, rect: { width: 1000, height: 700 },
  })
  if (!isValidElement<React.ComponentProps<typeof MosaicZoomImage>>(image)) throw new Error('Expected a zoomable image')
  expect(image.type).toBe(MosaicZoomImage)
  expect(image.props.disabled).toBe(false)
})

it('keeps the cover split and hover preload scoped to their own FreshBooks slides', () => {
  const project = galleryProject(mosaicProjects.find(item => item.id === 'freshbooks')!)
  renderToStaticMarkup(
    <MosaicViewer project={project} index={1} open origin={null} dockedDetails projectSlides
      initialComparisonValue={24} onIndexChange={() => {}} onRequestClose={() => {}} onExited={() => {}} />
  )
  const props = observed.props!
  const render = (index: number) => {
    const slide = props.render!.slide!({
      slide: props.slides![index], offset: index - 1, rect: { width: 800, height: 600 },
    })
    if (!isValidElement<ImageComparisonProps>(slide)) throw new Error('Expected a comparison')
    return slide
  }
  const list = render(0)
  const invoice = render(1)
  expect(list.props).toMatchObject({ value: 24, disabled: true })
  expect(invoice.props).toMatchObject({ value: 50, disabled: false })
  const url = project.media[1].comparison!.after.hover!.src
  expect(renderToStaticMarkup(list)).not.toContain(url)
  const loading = renderToStaticMarkup(invoice)
  expect(loading).toContain(url)
  expect(loading).toContain('data-comparison-state="loading"')
  expect(loading).not.toContain('data-demo-cursor')
})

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
        dividerFade={80} openingRevealSeconds={seconds} onIndexChange={() => {}} onRequestClose={() => {}} onExited={() => {}} />
    )
    const props = observed.props!
    const slide = props.render!.slide!({ slide: props.slides![0], offset: 0, rect: { width: 800, height: 600 } })
    if (!isValidElement<ImageComparisonProps>(slide)) throw new Error('Expected a comparison')
    expect(slide.props.disabled).toBe(false)
    expect(renderToStaticMarkup(slide)).toContain('--comparison-divider-fade:80px')
    expect(slide.props.onInteractiveReady).toBeTypeOf('function')
    slide.props.onInteractiveReady!()
    slide.props.onInteractiveReady!()
    if (animated) {
      expect(tween).toHaveBeenCalledTimes(1)
      expect(tween).toHaveBeenCalledWith({ value: 50, logoOffset: 0 }, expect.objectContaining({
        value: 100, logoOffset: 1, duration: seconds, ease: 'power2.inOut',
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

it('centres only releases in the middle quarter and preserves logo clearance at both edges', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const tween = vi.spyOn(gsap, 'to').mockReturnValue({ kill() {} } as gsap.core.Tween)
  try {
    const props = viewer(0)
    const slide = props.render!.slide!({ slide: props.slides![0], offset: 0, rect: { width: 800, height: 600 } })
    if (!isValidElement<ImageComparisonProps>(slide)) throw new Error('Expected a comparison')
    const release = slide.props.onRelease!
    release(50)
    expect(tween).not.toHaveBeenCalled()
    for (const [start, value, logoOffset] of [
      [-10, 0, -1], [0, 0, -1], [37.49, 0, -1],
      [37.5, 50, 0], [45, 50, 0], [62.5, 50, 0],
      [62.51, 100, 1], [100, 100, 1], [110, 100, 1],
    ]) {
      release(start)
      expect(tween).toHaveBeenLastCalledWith({ value: start, logoOffset: 0 }, expect.objectContaining({ value, logoOffset }))
    }
  } finally {
    tween.mockRestore()
    vi.unstubAllGlobals()
  }
})

it('keeps playback and seeking together for the docked NextPhrase video', () => {
  const { project } = readMosaicLocation('/work/nextphrase', onePagerProjects(mosaicProjects))!
  const videoProps = {
    project, index: 0, projectSlides: true, open: true, dockedDetails: true, origin: null,
    onIndexChange() {}, onRequestClose() {}, onExited() {},
  }
  expect(renderToStaticMarkup(<MosaicViewerLoader {...videoProps} />)).not.toContain(navigationLayout.withNavigation)
  renderToStaticMarkup(<MosaicViewer {...videoProps} />)
  const props = observed.props!
  expect(props.className).not.toContain(viewerStyles.withBottomControls)
  const footer = props.render!.slideFooter!({ slide: props.slides![0] })
  const markup = renderToStaticMarkup(footer)
  expect(markup.match(/aria-label="(?:Notes|Play video|Seek through [^"]+)"/g)).toEqual([
    'aria-label="Play video"', `aria-label="Seek through ${project.media[0].alt}"`,
  ])
})

it.each([0, 1])('shows the filmstrip without a Notes toggle on Toolbox slide %i', index => {
  const { project } = readMosaicLocation('/work/aarons-toolbox', onePagerProjects(mosaicProjects))!
  const chrome = renderToStaticMarkup(
    <MosaicViewer project={project} index={index} projectSlides open dockedDetails origin={null}
      onIndexChange={() => {}} onRequestClose={() => {}} onExited={() => {}} />,
  )
  const props = observed.props!
  expect(props.portal?.container).toHaveProperty('data-overlay-icons', 'light')
  expect(chrome).toContain('aria-label="Project slides"')
  expect(chrome).not.toContain('aria-label="Notes"')
  expect(renderToStaticMarkup(props.render!.slideFooter!({ slide: props.slides![index] }))).not.toContain('aria-label="Notes"')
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
