import { afterEach, describe, expect, it, vi } from 'vitest'
import { createComparisonPixelField } from '@/components/comparison/comparisonPixelField'
import { createComparisonDissolve } from '@/components/comparison/createComparisonDissolve'
import { comparisonPixelAverages } from '@/components/comparison/comparisonPixelAverages'

type Field = ReturnType<typeof createComparisonPixelField>
function blocks(field: Field) {
  const result: {
    column: number
    row: number
    before: number
    detail: number
  }[] = []
  field.forEachActive((column, row, before, detail) =>
    result.push({ column, row, before, detail }),
  )
  return result
}

describe('logo-sized comparison dissolve', () => {
  it('reveals opposite wedges above and below a stationary handle when the divider leans', () => {
    const field = createComparisonPixelField(100, 100, 50, 50)
    field.move(50, 0, -0.2)
    const wedges: unknown[] = []
    field.forEachActive(
      (column, row, _before, _detail, left, width, before, clip) =>
        wedges.push({ column, row, left, width, before, clip }),
    )
    expect(wedges).toEqual([
      {
        column: 1,
        row: 0,
        left: 50,
        width: 10,
        before: true,
        clip: { leftTop: 50, leftBottom: 50, rightTop: 60, rightBottom: 50 },
      },
      {
        column: 0,
        row: 1,
        left: 40,
        width: 10,
        before: false,
        clip: { leftTop: 50, leftBottom: 40, rightTop: 50, rightBottom: 50 },
      },
    ])
  })
  it('reveals every row at the rigid boundary and clips fills to the crossed area', () => {
    const field = createComparisonPixelField(100, 65, 30, 50)
    field.move(55, 0)
    const rectangles: number[][] = []
    field.forEachActive((_column, row, _before, _detail, left, width) =>
      rectangles.push([row, left, width]),
    )
    expect(rectangles).toEqual([
      [0, 50, 5],
      [1, 50, 5],
      [2, 50, 5],
    ])
  })
  it('finishes most squares normally, then progressively fewer in each longer duration band', () => {
    const field = createComparisonPixelField(30, 30000, 30, 0)
    field.move(100, 0)
    field.advance(449)
    expect(blocks(field)).toHaveLength(1000)
    let remaining = 1000
    const completed = [700, 900, 1100, 1400].map(time => {
      field.advance(time)
      const next = blocks(field).length
      const count = remaining - next
      remaining = next
      return count
    })
    expect(completed[0]).toBeGreaterThan(700)
    expect(completed[0]).toBeGreaterThan(completed[1])
    expect(completed[1]).toBeGreaterThan(completed[2])
    expect(completed[2]).toBeGreaterThan(completed[3])
    expect(completed[3]).toBeGreaterThan(0)
    expect(field.active).toBe(false)
  })
  it('averages all content and partial edge cells', () => {
    const red = [255, 0, 0, 255],
      blue = [0, 0, 255, 255],
      white = [255, 255, 255, 255]
    const data = new Uint8ClampedArray([
      ...red,
      ...blue,
      ...white,
      ...blue,
      ...red,
      ...white,
    ])
    expect(
      Array.from(comparisonPixelAverages({ data, width: 3, height: 2 }, 2)),
    ).toEqual([128, 0, 128, 255, 255, 255])
  })

  it('keeps the measured grid when raster dimensions round up', () => {
    const data = new Uint8ClampedArray(121 * 61 * 4).fill(255)
    expect(
      comparisonPixelAverages({ data, width: 121, height: 61 }, 30.1, 4, 2),
    ).toEqual(new Uint8ClampedArray(4 * 2 * 3).fill(255))
  })

  it('captures fractional source coverage and complete logo-sized cells, including partial edges', () => {
    const field = createComparisonPixelField(100, 65, 30, 50.5)
    expect([
      field.columns,
      field.rows,
      field.cellSize,
      field.sampleWidth,
    ]).toEqual([4, 3, 30, 100])
    field.move(51.5, 0)
    expect(blocks(field)).toHaveLength(3)
    expect(
      blocks(field).every(block => block.column === 1 && block.detail === 0),
    ).toBe(true)
    expect(blocks(field)[0].before).toBeCloseTo(20.5 / 30)
    field.advance(1500)
    expect(field.active).toBe(false)
    field.reset(95)
    field.move(100, 1600)
    expect(
      blocks(field).every(block => block.column === 3 && block.before === 0.5),
    ).toBe(true)
  })

  it('keeps stagger and captured source averages throughout the longer timing tail', () => {
    const field = createComparisonPixelField(120, 90, 30, 25)
    field.move(75, 0)
    field.advance(300)
    expect(
      blocks(field).every(
        block => block.before === 0 && block.detail > 0 && block.detail < 1,
      ),
    ).toBe(true)
    expect(
      new Set(blocks(field).map(block => block.detail)).size,
    ).toBeGreaterThan(1)
    field.advance(449)
    expect(field.active).toBe(true)
    field.advance(1500)
    expect(field.active).toBe(false)
    field.move(25, 1600)
    field.advance(1900)
    expect(
      blocks(field).every(
        block => block.before === 1 && block.detail > 0 && block.detail < 1,
      ),
    ).toBe(true)
    field.advance(3100)
    expect(field.active).toBe(false)
  })

  it('keeps the two directional effects on their own sides during a partial-tile reversal', () => {
    const field = createComparisonPixelField(100, 10, 10, 50)
    field.move(45, 0)
    field.advance(300)
    const previous = blocks(field)[0]
    field.move(48, 300)
    field.advance(300)
    const visible: {
      left: number
      width: number
      revealingBefore: boolean
      detail: number
    }[] = []
    field.forEachActive(
      (_column, _row, _before, detail, left, width, revealingBefore) =>
        visible.push({ left, width, revealingBefore, detail }),
    )
    expect(visible).toEqual([
      { left: 48, width: 2, revealingBefore: false, detail: previous.detail },
      { left: 45, width: 3, revealingBefore: true, detail: 0 },
    ])
    field.advance(1900)
    expect(field.active).toBe(false)
  })

  it('does not restart an adjacent fading block at an exact boundary', () => {
    const field = createComparisonPixelField(120, 60, 30, 75)
    const reference = createComparisonPixelField(120, 60, 30, 75)
    field.move(50, 0)
    reference.move(50, 0)
    field.advance(100)
    field.move(25, 100)
    field.advance(300)
    reference.advance(300)
    expect(blocks(field).filter(block => block.column === 2)).toEqual(
      blocks(reference),
    )
  })

  it('finishes endpoints and discards pending fills when reset', () => {
    const field = createComparisonPixelField(67, 35, 30, 50)
    field.move(100, 0)
    field.advance(1500)
    expect(field.active).toBe(false)
    field.move(0, 1600)
    expect(blocks(field).every(block => block.before === 1)).toBe(true)
    field.advance(3100)
    expect(field.active).toBe(false)
    field.move(100, 3200)
    field.reset(50)
    expect(blocks(field)).toEqual([])
  })
})

function fixture(reduced = false, initialSlope = 0) {
  vi.useFakeTimers()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), 16),
  )
  vi.stubGlobal('cancelAnimationFrame', clearTimeout)
  const motion = Object.assign(new EventTarget(), { matches: reduced })
  vi.stubGlobal('matchMedia', () => motion)
  vi.stubGlobal('window', { devicePixelRatio: 3 })
  const context = () => {
    const fills: { rect: number[]; color: string; alpha: number }[] = []
    const images: { args: unknown[]; alpha: number }[] = []
    const composites: string[] = []
    const drawing = {
      fills,
      images,
      composites,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      imageSmoothingEnabled: true,
      fillStyle: '',
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
      drawImage: vi.fn((...args: unknown[]) => {
        images.push({ args, alpha: drawing.globalAlpha })
      }),
      clearRect: vi.fn(),
      putImageData: vi.fn(),
      fillRect: vi.fn((...rect: number[]) => {
        composites.push(drawing.globalCompositeOperation)
        fills.push({
          rect,
          color: drawing.fillStyle,
          alpha: drawing.globalAlpha,
        })
      }),
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
    }
    return drawing
  }
  const drawing = context()
  const sampling = {
    ...context(),
    getImageData: vi.fn(
      (_x: number, _y: number, width: number, height: number) => {
        const data = new Uint8ClampedArray(width * height * 4)
        const channel = sampling.getImageData.mock.calls.length % 2 ? 0 : 2
        for (let i = 0; i < data.length; i += 4) {
          data[i + channel] = 200
          data[i + 3] = 255
        }
        return { data, width, height }
      },
    ),
  }
  const grayscaleDrawing = context()
  const surfaces: { width: number; height: number; sampled: boolean }[] = []
  const page = Object.assign(new EventTarget(), {
    hidden: false,
    createElement: vi.fn(() => {
      const surface = {
        width: 0,
        height: 0,
        sampled: false,
        getContext: (
          _type: string,
          options?: { willReadFrequently: boolean },
        ) => {
          surface.sampled = Boolean(options?.willReadFrequently)
          return surface.sampled ? sampling : grayscaleDrawing
        },
      }
      surfaces.push(surface)
      return surface
    }),
  })
  vi.stubGlobal('document', page)
  let resize = () => {}
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const before = { naturalWidth: 120, naturalHeight: 40 }
  const after = { naturalWidth: 240, naturalHeight: 120 }
  const root = {
    getBoundingClientRect: () => ({ width: 120, height: 60 }),
    querySelector: (selector: string) =>
      selector.includes('before') ? before : after,
  }
  let size = 30
  const pixel = { getBoundingClientRect: () => ({ width: size }) }
  const canvas = {
    width: 0,
    height: 0,
    hidden: true,
    closest: () => root,
    getContext: () => drawing,
  }
  const owner = createComparisonDissolve(
    root as unknown as HTMLElement,
    before as unknown as HTMLImageElement,
    after as unknown as HTMLImageElement,
    canvas as unknown as HTMLCanvasElement,
    pixel as unknown as HTMLElement,
    50,
    true,
    initialSlope,
  )!
  return {
    owner,
    canvas,
    drawing,
    sampling,
    surfaces,
    grayscaleDrawing,
    page,
    motion,
    before,
    after,
    disconnect,
    resize: (nextSize = size) => {
      size = nextSize
      resize()
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('single-canvas dissolve ownership', () => {
  it('starts at the resting diagonal and sweeps across upright pixel rows', () => {
    const { owner, drawing, canvas } = fixture(false, 1)
    owner.update(50, true, 1)
    expect(canvas.hidden).toBe(true)
    owner.update(75, true, 1)
    // At 2× resolution each 30px square occupies a fixed 60px raster row.
    expect(drawing.lineTo).toHaveBeenCalledWith(120, 0)
    expect(drawing.lineTo).toHaveBeenCalledWith(180, 60)
    expect(drawing.lineTo).toHaveBeenCalledWith(240, 120)
    expect(drawing.images.length).toBeGreaterThan(0)
    for (const { args } of drawing.images) {
      expect([0, 60]).toContain(args[6])
      expect(args[8]).toBe(60)
    }
    owner.destroy()
  })
  it('clips both pixel effects to the slanted reveal at display resolution', () => {
    const { owner, drawing } = fixture()
    owner.update(50, true, -0.2)
    expect(drawing.images.length).toBeGreaterThan(0)
    expect(drawing.fills.length).toBeGreaterThan(0)
    // At 2× density the divider runs through (132, 0), (120, 60), (108, 120).
    expect(drawing.lineTo).toHaveBeenCalledWith(132, 0)
    expect(drawing.lineTo).toHaveBeenCalledWith(120, 60)
    expect(drawing.lineTo).toHaveBeenCalledWith(108, 120)
    expect(drawing.clip).toHaveBeenCalledTimes(drawing.save.mock.calls.length * 2)
    expect(drawing.restore).toHaveBeenCalledTimes(drawing.save.mock.calls.length)
    owner.destroy()
  })
  it('reveals Before as full-detail grayscale tiles fading to colour, caching the screenshot once', async () => {
    const {
      owner,
      drawing,
      sampling,
      grayscaleDrawing,
      surfaces,
      before,
      canvas,
      resize,
    } = fixture()
    owner.update(100, true)
    const cached = surfaces.find(surface => !surface.sampled)!
    expect([cached.width, cached.height]).toEqual([240, 120])
    expect(grayscaleDrawing.drawImage).toHaveBeenCalledExactlyOnceWith(
      before,
      0,
      0,
      240,
      80,
    )
    expect(grayscaleDrawing.composites).toEqual(['source-over', 'saturation'])
    expect(grayscaleDrawing.fills.every(fill => fill.color === 'white')).toBe(
      true,
    )
    expect(drawing.fillRect).not.toHaveBeenCalled()
    expect(drawing.images.length).toBeGreaterThan(0)
    expect(
      drawing.images.every(
        image => image.args[0] === cached && image.alpha === 1,
      ),
    ).toBe(true)
    expect(sampling.getImageData).not.toHaveBeenCalled()
    drawing.images.length = 0
    await vi.advanceTimersByTimeAsync(300)
    expect(
      drawing.images.some(image => image.alpha > 0 && image.alpha < 1),
    ).toBe(true)
    expect(grayscaleDrawing.drawImage).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1200)
    expect(canvas.hidden).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    resize()
    expect([cached.width, cached.height]).toEqual([0, 0])
    owner.destroy()
  })
  it('uses both effects without crossing the boundary on a rapid partial-tile reversal', () => {
    const { owner, drawing, surfaces } = fixture()
    owner.update(45, true)
    drawing.fills.length = 0
    owner.update(48, true)
    const cached = surfaces.find(surface => !surface.sampled)!
    expect(drawing.fills.length).toBeGreaterThan(0)
    for (const fill of drawing.fills)
      expect(fill.rect[0]).toBeGreaterThanOrEqual(240 * 0.48)
    expect(drawing.images.length).toBeGreaterThan(0)
    for (const image of drawing.images) {
      expect(image.args[0]).toBe(cached)
      expect(Number(image.args[5]) + Number(image.args[7])).toBeCloseTo(
        240 * 0.48,
      )
    }
    owner.destroy()
    expect([cached.width, cached.height]).toEqual([0, 0])
  })
  it.each([
    { shade: 0, expected: 'rgb(26 26 26)' },
    { shade: 12, expected: 'rgb(38 38 38)' },
  ])(
    'lifts dark averaged fills at shade $shade without changing screenshot detail',
    ({ shade, expected }) => {
      const { owner, drawing, sampling } = fixture()
      sampling.getImageData.mockImplementation((_x, _y, width, height) => {
        const data = new Uint8ClampedArray(width * height * 4).fill(shade)
        for (let i = 3; i < data.length; i += 4) data[i] = 255
        return { data, width, height }
      })
      owner.update(0, true)
      expect(drawing.fills.length).toBeGreaterThan(0)
      expect(drawing.fills.every(fill => fill.color === expected)).toBe(true)
      expect(drawing.drawImage).not.toHaveBeenCalled()
      owner.destroy()
    },
  )
  it.each([{ destination: 0, sourceColor: 'rgb(255 26 26)' }])(
    'never reveals sharp source pixels while moving toward $destination%',
    async ({ destination, sourceColor }) => {
      const { owner, drawing, canvas } = fixture()
      owner.update(destination, true)
      expect(
        drawing.fills.every(
          fill => fill.alpha === 1 && fill.color === sourceColor,
        ),
      ).toBe(true)
      drawing.fills.length = 0
      await vi.advanceTimersByTimeAsync(300)
      expect(drawing.fills.length).toBeGreaterThan(0)
      expect(drawing.fills.every(fill => fill.color === sourceColor)).toBe(true)
      expect(drawing.fills.some(fill => fill.alpha > 0 && fill.alpha < 1)).toBe(
        true,
      )
      expect(drawing.drawImage).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1200)
      expect(canvas.hidden).toBe(true)
      owner.destroy()
    },
  )
  it('fades only captured source-color fills over the CSS destination, never painting sharp source images', async () => {
    const { owner, canvas, drawing, sampling, surfaces, page, before, after } =
      fixture()
    expect(sampling.getImageData).not.toHaveBeenCalled()
    expect([canvas.width, canvas.height]).toEqual([240, 120])
    owner.update(0, true)
    expect(drawing.fills).toContainEqual({
      rect: [0, 0, 60, 60],
      color: 'rgb(255 26 26)',
      alpha: 1,
    })
    expect(drawing.drawImage).not.toHaveBeenCalled()
    expect(sampling.drawImage).toHaveBeenCalledWith(before, 0, 0, 120, 40)
    expect(sampling.drawImage).toHaveBeenCalledWith(after, 0, 0, 120, 60)
    expect(surfaces.find(surface => surface.sampled)?.width).toBe(0)
    drawing.fills.length = 0
    await vi.advanceTimersByTimeAsync(300)
    expect(
      drawing.fills.some(
        fill => fill.rect[2] === 60 && fill.alpha > 0 && fill.alpha < 1,
      ),
    ).toBe(true)
    expect(page.createElement.mock.calls).toEqual([['canvas']])
    expect(drawing.fills.every(fill => fill.color === 'rgb(255 26 26)')).toBe(
      true,
    )
    expect(drawing.drawImage).not.toHaveBeenCalled()
    expect(sampling.getImageData).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1200)
    expect(canvas.hidden).toBe(true)
    expect(drawing.globalAlpha).toBe(1)
    expect(vi.getTimerCount()).toBe(0)
    owner.destroy()
  })

  it('retains the sharp CSS destination if average colors cannot be read', () => {
    const { owner, canvas, drawing, sampling, surfaces } = fixture()
    sampling.getImageData.mockImplementation(() => {
      throw new Error('Unreadable pixels')
    })
    owner.update(25, true)
    expect(canvas.hidden).toBe(true)
    expect(drawing.fills).toHaveLength(0)
    expect(drawing.drawImage).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    expect(surfaces.find(surface => surface.sampled)?.width).toBe(0)
    owner.update(0, true)
    expect(sampling.getImageData).toHaveBeenCalledOnce()
    owner.destroy()
  })

  it('shows sharp images immediately under reduced motion without sampling', () => {
    const { owner, canvas, drawing, sampling } = fixture(true)
    owner.update(100, true)
    expect(canvas.hidden).toBe(true)
    expect(drawing.drawImage).not.toHaveBeenCalled()
    expect(sampling.getImageData).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    owner.destroy()
  })

  it.each(['motion', 'hidden', 'disabled', 'destroy'] as const)(
    'cancels animation for %s',
    async reason => {
      const { owner, canvas, motion, page } = fixture()
      owner.update(100, true)
      if (reason === 'motion') {
        motion.matches = true
        motion.dispatchEvent(new Event('change'))
      }
      if (reason === 'hidden') {
        page.hidden = true
        page.dispatchEvent(new Event('visibilitychange'))
      }
      if (reason === 'disabled') owner.update(50, false)
      if (reason === 'destroy') owner.destroy()
      expect(canvas.hidden).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
      await vi.advanceTimersByTimeAsync(900)
      expect(canvas.hidden).toBe(true)
      owner.destroy()
    },
  )

  it('invalidates geometry and cached colors on resize and releases resources on unmount', () => {
    const { owner, canvas, sampling, resize, disconnect } = fixture()
    owner.update(25, true)
    expect(sampling.getImageData).toHaveBeenCalledTimes(2)
    resize(20)
    expect(canvas.hidden).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    owner.update(0, true)
    expect(sampling.getImageData).toHaveBeenCalledTimes(4)
    owner.destroy()
    expect(disconnect).toHaveBeenCalledOnce()
    expect(canvas.width).toBe(0)
    owner.update(25, true)
    expect(vi.getTimerCount()).toBe(0)
  })
})
