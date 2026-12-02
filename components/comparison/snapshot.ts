import { clipComparisonSide } from './types'

/** Paint the same top-aligned, width-normalized layers used by MosaicComparison. */
export function captureComparisonSurface(
  comparison: HTMLElement,
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = Number(comparison.dataset.comparisonWidth)
  canvas.height = Math.ceil(Number(comparison.dataset.comparisonHeight))
  if (!canvas.width || !canvas.height) return null
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (comparison.dataset.comparisonState !== 'ready') return canvas
  const divider = comparison.querySelector<HTMLElement>(
    '[data-comparison-divider]',
  )
  const style = divider && getComputedStyle(divider)
  const scale = canvas.width / (comparison.clientWidth || canvas.width)
  // The card's CSS hover animation can move beyond the authored midpoint.
  const dividerX = style?.left?.endsWith('px')
    ? parseFloat(style.left) * scale
    : (Number(
        comparison.dataset.comparisonDividerValue ??
          comparison.dataset.comparisonValue,
      ) /
        100) *
      canvas.width
  const slope =
    style?.transform && style.transform !== 'none'
      ? new DOMMatrixReadOnly(style.transform).c
      : 0
  const offset = (canvas.height / 2) * slope
  const topX = dividerX - offset
  const bottomX = dividerX + offset
  for (const side of ['after', 'before']) {
    const image = comparison.querySelector<HTMLImageElement>(
      `[data-comparison-side="${side}"] img`,
    )
    context.save()
    clipComparisonSide(
      context,
      side === 'before' ? 0 : canvas.width,
      topX,
      bottomX,
      0,
      canvas.height,
    )
    if (image?.complete && image.naturalWidth)
      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        (image.naturalHeight * canvas.width) / image.naturalWidth,
      )
    context.restore()
  }
  const dissolve = comparison.querySelector<HTMLCanvasElement>(
    'canvas[data-comparison-dissolve]:not([hidden])',
  )
  if (dissolve && dissolve.width > 0 && dissolve.height > 0)
    context.drawImage(dissolve, 0, 0, canvas.width, canvas.height)
  const tint = getComputedStyle(comparison, '::after')
  const tintOpacity = Number(tint.opacity)
  if (Math.max(topX, bottomX) > 0 && tintOpacity > 0) {
    context.save()
    clipComparisonSide(context, 0, topX, bottomX, 0, canvas.height)
    context.globalCompositeOperation = 'color'
    context.globalAlpha = tintOpacity
    context.fillStyle = tint.backgroundColor
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.restore()
  }
  if (style) {
    const width = parseFloat(style.width) * scale
    context.transform(1, 0, slope, 1, -offset, 0)
    context.fillStyle = style.backgroundColor
    context.fillRect(dividerX - width / 2, 0, width, canvas.height)
  }
  return canvas
}
