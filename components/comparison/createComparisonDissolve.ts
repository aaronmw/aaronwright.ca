import { createComparisonPixelField } from './comparisonPixelField'
import { comparisonPixelAverages } from './comparisonPixelAverages'
import { clipComparisonSide } from './types'

/** Progressive enhancement over the CSS comparison; no image requests or input ownership. */
export function createComparisonDissolve(
  root: HTMLElement,
  before: HTMLImageElement,
  after: HTMLImageElement,
  canvas: HTMLCanvasElement,
  pixel: HTMLElement,
  initialValue: number,
  initialEnabled: boolean,
  initialSlope = 0,
) {
  const context = canvas.getContext('2d')
  if (!root || !before || !after || !context) return null
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let value = initialValue
  let slope = initialSlope
  let enabled = initialEnabled
  let destroyed = false
  let frame = 0
  let width = 0
  let height = 0
  let field: ReturnType<typeof createComparisonPixelField> | undefined
  let averages: [Uint8ClampedArray, Uint8ClampedArray] | null | undefined
  let grayscale: HTMLCanvasElement | null | undefined

  function releaseGrayscale() {
    if (grayscale) grayscale.width = grayscale.height = 0
    grayscale = undefined
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    canvas.hidden = true
    field?.reset(value, slope)
  }
  function permitted() {
    return enabled && !motion.matches && !document.hidden
  }
  function resize() {
    if (destroyed) return
    const bounds = root!.getBoundingClientRect()
    const cell = pixel.getBoundingClientRect().width
    stop()
    averages = undefined
    releaseGrayscale()
    width = bounds.width
    height = bounds.height
    if (!(width > 0 && height > 0 && cell > 0)) {
      field = undefined
      return
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    field = createComparisonPixelField(width, height, cell, value)
    field.reset(value, slope)
  }
  function prepareAverages() {
    if (averages !== undefined || !field) return
    const sample = document.createElement('canvas')
    sample.width = field.sampleWidth
    sample.height = Math.ceil(height)
    try {
      const sampling = sample.getContext('2d', { willReadFrequently: true })
      if (!sampling) {
        averages = null
        return
      }
      const read = (image: HTMLImageElement) => {
        sampling.fillStyle = 'white'
        sampling.fillRect(0, 0, sample.width, sample.height)
        sampling.drawImage(
          image,
          0,
          0,
          width,
          (image.naturalHeight * width) / image.naturalWidth,
        )
        return comparisonPixelAverages(
          sampling.getImageData(0, 0, sample.width, sample.height),
          field!.cellSize,
          field!.columns,
          field!.rows,
        )
      }
      averages = [read(before!), read(after!)]
    } catch {
      // Unreadable/cross-origin pixels retain the sharp CSS comparison.
      averages = null
    } finally {
      sample.width = sample.height = 0
    }
  }
  function prepareGrayscale() {
    if (grayscale !== undefined) return
    const image = document.createElement('canvas')
    image.width = canvas.width
    image.height = canvas.height
    try {
      const drawing = image.getContext('2d')
      if (!drawing) throw new Error('Canvas unavailable')
      drawing.fillStyle = 'white'
      drawing.fillRect(0, 0, image.width, image.height)
      drawing.drawImage(
        before,
        0,
        0,
        image.width,
        (before.naturalHeight * width * image.height) /
          (before.naturalWidth * height),
      )
      // Desaturate once at display resolution, retaining all destination detail
      // and the white space below a shorter screenshot. No per-frame filters.
      drawing.globalCompositeOperation = 'saturation'
      if (drawing.globalCompositeOperation !== 'saturation')
        throw new Error('Compositing unavailable')
      drawing.fillRect(0, 0, image.width, image.height)
      drawing.globalCompositeOperation = 'source-over'
      grayscale = image
    } catch {
      image.width = image.height = 0
      grayscale = null
    }
  }
  function paint() {
    if (!field) return false
    const drawing = context!
    let painted = false
    drawing.globalCompositeOperation = 'source-over'
    drawing.clearRect(0, 0, canvas.width, canvas.height)
    // CSS supplies the full-colour destination. Fade grayscale destination
    // tiles over Before, and enhanced average source fills over After.
    const scaleX = canvas.width / width
    const scaleY = canvas.height / height
    field.forEachActive(
      (
        column,
        row,
        beforeAmount,
        detail,
        left,
        revealedWidth,
        revealingBefore,
        clip,
      ) => {
        if (!revealedWidth) return
        const x = left * scaleX
        const y = row * field!.cellSize * scaleY
        const tileWidth = revealedWidth * scaleX
        const tileHeight =
          Math.min(field!.cellSize, height - row * field!.cellSize) * scaleY
        if (revealingBefore) {
          prepareGrayscale()
          if (!grayscale) return
        } else {
          prepareAverages()
          if (!averages) return
        }
        if (clip) {
          drawing.save()
          clipComparisonSide(
            drawing,
            canvas.width,
            clip.leftTop * scaleX,
            clip.leftBottom * scaleX,
            y,
            y + tileHeight,
          )
          clipComparisonSide(
            drawing,
            0,
            clip.rightTop * scaleX,
            clip.rightBottom * scaleX,
            y,
            y + tileHeight,
          )
        }
        drawing.globalAlpha = 1 - detail
        if (revealingBefore) {
          drawing.drawImage(
            grayscale!,
            x,
            y,
            tileWidth,
            tileHeight,
            x,
            y,
            tileWidth,
            tileHeight,
          )
          if (clip) drawing.restore()
          painted = true
          return
        }
        const [beforeColors, afterColors] = averages!
        const index = (row * field!.columns + column) * 3
        const color = (channel: number) =>
          Math.round(
            beforeColors[index + channel] * beforeAmount +
              afterColors[index + channel] * (1 - beforeAmount),
          )
        const red = color(0),
          green = color(1),
          blue = color(2)
        const luminance = 0.213 * red + 0.715 * green + 0.072 * blue
        // Paint all boosts into the fill so snapshots preserve them too.
        const enhance = (channel: number) => {
          const saturated = Math.max(0, luminance + (channel - luminance) * 1.3)
          const brightened = saturated * 1.15
          // A 10% white lift affects even black, unlike brightness alone.
          return Math.round(Math.min(255, brightened * 0.9 + 255 * 0.1))
        }
        drawing.fillStyle = `rgb(${enhance(red)} ${enhance(green)} ${enhance(blue)})`
        drawing.fillRect(x, y, tileWidth, tileHeight)
        if (clip) drawing.restore()
        painted = true
      },
    )
    drawing.globalAlpha = 1
    canvas.hidden = !painted
    return painted
  }
  function tick(now: number) {
    frame = 0
    if (destroyed || !permitted() || !field) {
      stop()
      return
    }
    if (draw(now)) frame = requestAnimationFrame(tick)
  }
  function draw(now: number) {
    if (!field) return false
    field.move(value, now, slope)
    field.advance(now)
    if (field.active && paint()) return true
    canvas.hidden = true
    return false
  }
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  observer.observe(pixel)
  motion.addEventListener('change', stop)
  document.addEventListener('visibilitychange', stop)
  resize()
  return {
    settle: stop,
    update(nextValue: number, nextEnabled: boolean, nextSlope = 0) {
      if (destroyed) return
      value = nextValue
      slope = nextSlope
      enabled = nextEnabled
      if (
        !permitted() ||
        !field ||
        !before!.naturalWidth ||
        !after!.naturalWidth
      ) {
        stop()
        return
      }
      const now = performance.now()
      if (draw(now) && !frame) frame = requestAnimationFrame(tick)
    },
    destroy() {
      destroyed = true
      stop()
      observer.disconnect()
      motion.removeEventListener('change', stop)
      document.removeEventListener('visibilitychange', stop)
      canvas.width = canvas.height = 0
      averages = undefined
      releaseGrayscale()
    },
  }
}
