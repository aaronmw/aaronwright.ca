import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import { galleryProject } from '@/components/gallery/projects'
import { onePagerTheme } from '@/components/one-pager/themes'
import {
  comparisonBlurb,
  comparisonFrame,
  comparisonState,
  resetComparison,
  serializeComparisonBlurbs,
} from '@/components/mosaic/comparison'
import { MosaicComparison } from '@/components/mosaic/MosaicComparison'
import { MosaicCoverMedia } from '@/components/mosaic/MosaicCoverMedia'
import { MosaicProjectBlurb } from '@/components/mosaic/MosaicProjectBlurb'
import { captureComparisonCanvas } from '@/components/mosaic/mediaSnapshot'
import {
  createComparisonDraftStore,
  readComparisonDrafts,
} from '@/components/gallery/comparisonDrafts'

const projects = mosaicProjects.map(galleryProject)
const comparisons = projects.filter(project => project.media[0].comparison)

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('gallery-only comparison media', () => {
  it('replaces exactly two videos, preserves project order and shelf copy, and leaves /work intact', () => {
    expect(comparisons.map(project => project.id).sort()).toEqual([
      'freshbooks',
      'loopio',
    ])
    expect(projects.map(project => project.id)).toEqual(
      mosaicProjects.map(project => project.id),
    )
    for (const original of mosaicProjects) {
      const gallery = projects.find(project => project.id === original.id)!
      expect(gallery.summary).toBe(original.summary)
      expect(gallery.longSummary).toBe(original.longSummary)
      if (['loopio', 'freshbooks'].includes(original.id)) {
        expect(original.media[0].video).toBe(true)
        expect(original.media[0].segments?.length).toBeGreaterThan(0)
        expect(original.comparisonBlurbs).toBeUndefined()
        expect(original.media[0].comparison).toBeUndefined()
        expect(gallery.media).toHaveLength(original.id === 'freshbooks' ? 5 : 2)
        expect(gallery.media[0].video).toBe(false)
        expect(gallery.media[0].segments).toBeUndefined()
        expect(gallery.composition.zoom).toBe(1)
        expect(gallery.comparisonBlurbs?.midpoint).toBe(original.longSummary)
        const loopio = original.id === 'loopio'
        expect(gallery.comparisonBlurbs?.before).toContain(loopio ? 'RFP response' : 'when I joined in 2012')
        expect(gallery.comparisonBlurbs?.after).toContain(loopio ? 'Project Workspace' : 'Meta Pane')
      } else if (original.id === 'aarons-toolbox') {
        expect(gallery.media).toHaveLength(6)
        expect(gallery.media[0]).toBe(original.media[0])
      } else if (original.id === 'radio-app') {
        // The gallery leads with Modern Radio and preserves the original demo as slide two.
        expect(original.media.map(slide => slide.id)).toEqual(['radio-app-demo'])
        expect(gallery).toEqual({
          ...original,
          media: [
            expect.objectContaining({
              id: 'radio-app-modern',
              src: '/portfolio/radio-app/modern.mp4',
              video: true,
            }),
            original.media[0],
          ],
        })
        expect(gallery.media[1]).toBe(original.media[0])
      } else expect(gallery).toBe(original)
    }
  })
  it.each(comparisons)(
    'keeps $id previews fixed at midpoint and bypasses video in either playback mode',
    project => {
      for (const active of [true, false]) {
        const cover = renderToStaticMarkup(
          <MosaicCoverMedia
            media={project.media[0]}
            paused={false}
            active={active}
          />,
        )
        expect(cover).not.toContain('<video')
        expect(cover).not.toContain('<source')
        expect(cover).not.toContain('type="range"')
        expect(cover).toContain('data-comparison-value="50"')
        expect(cover).toContain(
          `--comparison-before-tint:${onePagerTheme(project.id).fill}`,
        )
      }
      const preview = renderToStaticMarkup(
        <MosaicComparison
          comparison={project.media[0].comparison!}
          value={100}
        />,
      )
      expect(preview).toContain('data-comparison-value="50"')
      expect(preview).not.toContain('data-viewport')
    },
  )
})

describe('complete image framing and controls', () => {
  it.each(comparisons)(
    'normalizes $id by width and reserves the taller image’s proportions from the loading state',
    project => {
      const media = project.media[0]
      const pair = media.comparison!
      expect(comparisonFrame(pair)).toEqual({
        width: media.width,
        height: media.height,
      })
      expect(media.height).toBeGreaterThanOrEqual(
        (pair.before.height * media.width) / pair.before.width,
      )
      expect(media.height).toBeGreaterThanOrEqual(
        (pair.after.height * media.width) / pair.after.width,
      )
      const markup = renderToStaticMarkup(
        <MosaicComparison
          comparison={pair}
          interactive
          value={100}
        />,
      )
      expect(markup).toContain(`aspect-ratio:${media.width} / ${media.height}`)
      expect(markup).toContain('data-comparison-state="loading"')
      expect(markup).toContain('type="range"')
      expect(markup).toContain('data-viewport="true"')
      expect(markup).not.toContain('--comparison-before-tint:')
      expect(markup).toContain('disabled=""')
      expect(markup).toContain('aria-valuetext="100% Before, 0% After"')
      expect(markup).not.toMatch(/>(Before|After)</)
      for (const image of [pair.before, pair.after]) {
        expect(markup).toContain(
          `width="${image.width}" height="${image.height}"`,
        )
        expect(markup).toContain(image.alt)
      }
    },
  )
  it('uses normalized height, rather than the greatest raw pixel height', () => {
    expect(
      comparisonFrame({
        before: { src: '', alt: '', width: 100, height: 200 },
        after: { src: '', alt: '', width: 400, height: 300 },
      }),
    ).toEqual({ width: 400, height: 800 })
  })
  it.each([
    [-50, 0],
    [150, 100],
  ])(
    'keeps an off-image divider at %s while announcing %s%% Before',
    (value, before) => {
      const markup = renderToStaticMarkup(
        <MosaicComparison
          comparison={comparisons[0].media[0].comparison!}
          interactive
          value={value}
        />,
      )
      expect(markup).toContain(`data-comparison-divider-value="${value}"`)
      expect(markup).toContain(`data-comparison-value="${before}"`)
      expect(markup).toContain(
        `aria-valuetext="${before}% Before, ${100 - before}% After"`,
      )
    },
  )
  it.each([
    ...[false, true].flatMap(activeDissolve =>
      [-50, 50, 70, 100, 150].map(value => ({
        activeDissolve,
        value,
        slope: 0,
      })),
    ),
    { activeDissolve: false, value: 25, slope: 0.1 },
    { activeDissolve: false, value: 75, slope: -0.1 },
    { activeDissolve: false, value: 0, slope: 0 },
  ])(
    'snapshots the visible comparison at $value with slope $slope and active dissolve: $activeDissolve',
    ({ activeDissolve, value, slope }) => {
      const pair = comparisons.find(project => project.id === 'freshbooks')!
        .media[value === 0 ? 1 : 0].comparison!
      const editing = pair.after.hover && { naturalWidth: pair.after.width, naturalHeight: pair.after.height }
      const frame = comparisonFrame(pair)
      const context = {
        fillStyle: '',
        fillRect: vi.fn(function (this: CanvasRenderingContext2D) {
          return {
            blend: this.globalCompositeOperation,
            opacity: this.globalAlpha,
            color: this.fillStyle,
          }
        }),
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        transform: vi.fn(),
        clip: vi.fn(),
        drawImage: vi.fn(),
      }
      const canvas = { width: 0, height: 0, getContext: () => context }
      vi.stubGlobal('document', { createElement: () => canvas })
      const surface = {}
      const divider = {}
      const dividerColor = 'rgb(15, 117, 221)' // FreshBooks navigation blue
      const dissolve = { width: 1200, height: 900 }
      const tintOpacity = Math.max(0, Math.min(1, (100 - value) / 50))
      const overlay = activeDissolve ? 'rgb(128, 128, 128)' : pair.before.tint
      const matrix = `matrix(1, 0, ${slope}, 1, -3, 0)`
      vi.stubGlobal(
        'DOMMatrixReadOnly',
        class {
          constructor(transform: string) {
            expect(transform).toBe(matrix)
          }
          c = slope
        },
      )
      vi.stubGlobal(
        'getComputedStyle',
        vi.fn((_element, pseudo) =>
          pseudo === '::after'
            ? {
                opacity: String(tintOpacity),
                backgroundColor: overlay,
              }
            : {
                opacity: _element === editing ? '0.6' : '1',
                left: activeDissolve
                  ? undefined
                  : `${(frame.width * value) / 200}px`,
                width: '6px',
                transform: matrix,
                backgroundColor: dividerColor,
              },
        ),
      )
      const images = Object.fromEntries(
        ['before', 'after'].map(side => {
          const image = pair[side as keyof typeof pair]
          return [
            side,
            {
              complete: true,
              naturalWidth: image.width,
              naturalHeight: image.height,
            },
          ]
        }),
      )
      const comparison = {
        clientWidth: frame.width / 2,
        dataset: {
          comparisonWidth: frame.width,
          comparisonHeight: frame.height,
          // Static previews keep their authored midpoint as CSS moves the split.
          comparisonValue: activeDissolve
            ? Math.max(0, Math.min(100, value))
            : 50,
          comparisonDividerValue: activeDissolve ? value : 50,
          comparisonState: 'ready',
        },
        querySelector: (query: string) => {
          if (query === '[data-comparison-surface]') return surface
          if (query === '[data-comparison-divider]') return divider
          if (query === 'img[data-comparison-hover]') return editing
          if (query === 'canvas[data-comparison-dissolve]:not([hidden])')
            return activeDissolve ? dissolve : null
          return images[query.includes('before') ? 'before' : 'after']
        },
      }
      const result = captureComparisonCanvas({
        querySelector: () => comparison,
      } as unknown as HTMLElement)
      expect(result).toBe(canvas)
      expect(context.drawImage).toHaveBeenNthCalledWith(
        1,
        images.after,
        0,
        0,
        frame.width,
        (pair.after.height * frame.width) / pair.after.width,
      )
      expect(context.drawImage).toHaveBeenNthCalledWith(
        2,
        images.before,
        0,
        0,
        frame.width,
        (pair.before.height * frame.width) / pair.before.width,
      )
      const dividerX = (frame.width * value) / 100
      const offset = (canvas.height / 2) * slope
      expect(context.moveTo.mock.calls.slice(0, 2)).toEqual([
        [canvas.width, 0],
        [0, 0],
      ])
      expect(context.lineTo.mock.calls.slice(0, 6)).toEqual([
        [dividerX - offset, 0],
        [dividerX + offset, canvas.height],
        [canvas.width, canvas.height],
        [dividerX - offset, 0],
        [dividerX + offset, canvas.height],
        [0, canvas.height],
      ])
      expect(context.transform).toHaveBeenCalledWith(1, 0, slope, 1, -offset, 0)
      expect(context.fillRect).toHaveBeenLastCalledWith(
        dividerX - 6,
        0,
        12,
        Math.ceil(frame.height),
      )
      expect(context.drawImage).toHaveBeenCalledTimes(activeDissolve || editing ? 3 : 2)
      if (editing)
        expect(context.drawImage).toHaveBeenLastCalledWith(editing, 0, 0, frame.width, frame.height)
      if (value > 0 && tintOpacity > 0) {
        expect(context.fillRect).toHaveBeenNthCalledWith(
          2,
          0,
          0,
          frame.width,
          canvas.height,
        )
        expect(context.fillRect.mock.invocationCallOrder[1]).toBeGreaterThan(
          context.drawImage.mock.invocationCallOrder.at(-1)!,
        )
        expect(context.fillRect.mock.results[1].value).toEqual({
          blend: 'color',
          opacity: tintOpacity,
          color: overlay,
        })
      } else {
        expect(context.fillRect).toHaveBeenCalledTimes(2)
      }
      if (activeDissolve)
        expect(context.drawImage).toHaveBeenLastCalledWith(
          dissolve,
          0,
          0,
          frame.width,
          Math.ceil(frame.height),
        )
      expect(context.fillRect).toHaveBeenCalledWith(0, 0, frame.width, Math.ceil(frame.height))
      expect(getComputedStyle).toHaveBeenCalledWith(divider)
      expect(getComputedStyle).toHaveBeenCalledWith(surface, '::after')
      expect(context.fillStyle).toBe(dividerColor)
      comparison.dataset.comparisonState = 'loading'
      context.drawImage.mockClear()
      captureComparisonCanvas({
        querySelector: () => comparison,
      } as unknown as HTMLElement)
      expect(context.drawImage).not.toHaveBeenCalled()
    },
  )
})

describe('comparison Notes and drafts', () => {
  it('enters at 30/70 and retains each dominant state through a three-point release margin', () => {
    expect(comparisonState(69)).toBe('midpoint')
    expect(comparisonState(70)).toBe('before')
    expect(comparisonState(67, 'before')).toBe('before')
    expect(comparisonState(66.99, 'before')).toBe('midpoint')
    expect(comparisonState(31)).toBe('midpoint')
    expect(comparisonState(30)).toBe('after')
    expect(comparisonState(33, 'after')).toBe('after')
    expect(comparisonState(33.01, 'after')).toBe('midpoint')
    expect(comparisonState(0, 'before')).toBe('after')
    expect(comparisonState(100, 'after')).toBe('before')
  })
  it('falls back for empty state copy and exports exact Markdown, including deliberately empty fields', () => {
    const project = {
      ...comparisons[0],
      comparisonBlurbs: { midpoint: '**Both**', before: ' \n ', after: '' },
    }
    expect(comparisonBlurb(project, 'before')).toBe(project.longSummary)
    expect(comparisonBlurb(project, 'after')).toBe(project.longSummary)
    expect(comparisonBlurb(project, 'midpoint')).toBe('**Both**')
    const copy = JSON.parse(serializeComparisonBlurbs(project)).projects[
      project.id
    ].comparisonBlurbs
    expect(copy).toEqual(project.comparisonBlurbs)
    const markup = renderToStaticMarkup(
      <MosaicProjectBlurb
        project={{
          ...project,
          longSummary: comparisonBlurb(project, 'midpoint'),
        }}
        contentKey="midpoint"
        visible
        video={false}
      />,
    )
    expect(markup).toContain('<strong>Both</strong>')
    expect(markup).toContain('aria-label="Minimize project details"')
    expect(markup).not.toContain('data-video=')
  })
  it('restores independent local project drafts without changing authored sources', () => {
    let saved: string | null = null
    vi.stubGlobal('localStorage', {
      getItem: () => saved,
      setItem: (_key: string, value: string) => {
        saved = value
      },
    })
    const store = createComparisonDraftStore(projects)
    store.getSnapshot()
    for (const project of comparisons)
      store.change(project.id, {
        midpoint: project.id,
        before: '',
        after: '**After**',
      })
    const next = createComparisonDraftStore(projects)
    for (const project of comparisons) {
      expect(
        next.getSnapshot().find(item => item.id === project.id)
          ?.comparisonBlurbs?.midpoint,
      ).toBe(project.id)
      expect(project.comparisonBlurbs?.midpoint).not.toBe(project.id)
    }
    expect(next.getServerSnapshot()).toBe(projects)
    expect(readComparisonDrafts('{bad')).toEqual({})
    expect(readComparisonDrafts('{"loopio":{"before":1}}')).toEqual({})
  })
})

describe('interrupted comparison return', () => {
  function clock() {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      setTimeout(() => callback(performance.now()), 16),
    )
    vi.stubGlobal('cancelAnimationFrame', clearTimeout)
  }
  it('paints midpoint before allowing the viewer snapshot', async () => {
    clock()
    const change = vi.fn(),
      snapshot = vi.fn()
    const reset = resetComparison(
      100,
      change,
      new AbortController().signal,
      false,
    )
    void reset.then(snapshot)
    await vi.advanceTimersByTimeAsync(80)
    expect(change.mock.lastCall![0]).toBeGreaterThan(50)
    expect(change.mock.lastCall![0]).toBeLessThan(100)
    expect(snapshot).not.toHaveBeenCalled()
    await vi.runAllTimersAsync()
    await reset
    expect(change).toHaveBeenLastCalledWith(50)
    expect(snapshot).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('stops all stale divider writes on history reversal or unmount', async () => {
    clock()
    const controller = new AbortController(),
      change = vi.fn()
    const reset = resetComparison(0, change, controller.signal, false)
    await vi.advanceTimersByTimeAsync(32)
    controller.abort()
    await reset
    const calls = change.mock.calls.length
    await vi.runAllTimersAsync()
    expect(change).toHaveBeenCalledTimes(calls)
    expect(change.mock.lastCall![0]).not.toBe(50)
    expect(vi.getTimerCount()).toBe(0)
    const stale = vi.fn()
    await resetComparison(100, stale, controller.signal, false)
    expect(stale).not.toHaveBeenCalled()
  })
  it('resets immediately for reduced motion without interpolated values', async () => {
    clock()
    const change = vi.fn()
    const reset = resetComparison(0, change, new AbortController().signal, true)
    expect(change).toHaveBeenCalledExactlyOnceWith(50)
    await vi.runAllTimersAsync()
    await reset
    expect(change).toHaveBeenCalledOnce()
  })
})
