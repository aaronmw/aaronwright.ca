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
  const before = Number(comparison.dataset.comparisonValue) / 100
  for (const side of ['after', 'before']) {
    const image = comparison.querySelector<HTMLImageElement>(
      `[data-comparison-side="${side}"] img`,
    )
    context.save()
    if (side === 'before') {
      context.beginPath()
      context.rect(0, 0, canvas.width * before, canvas.height)
      context.clip()
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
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
  const divider = comparison.querySelector<HTMLElement>(
    '[data-comparison-divider]',
  )
  if (divider) {
    const position =
      Number(
        comparison.dataset.comparisonDividerValue ??
          comparison.dataset.comparisonValue,
      ) / 100
    const style = getComputedStyle(divider)
    const width =
      (parseFloat(style.width) * canvas.width) /
      (comparison.clientWidth || canvas.width)
    context.fillStyle = style.backgroundColor
    context.fillRect(
      canvas.width * position - width / 2,
      0,
      width,
      canvas.height,
    )
  }
  return canvas
}
