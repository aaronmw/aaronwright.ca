export const defaultDividerAngle = 0
export const defaultDividerHitboxWidth = 100

export type CursorDemo = {
  /** Fingertip position in percentages of the displayed image. */
  x: number
  y: number
  delaySeconds: number
  holdSeconds: number
  replaySeconds: number
}

export type ComparisonHover = {
  src: string
  /** Hover bounds in the idle image's source pixels. */
  region: { x: number; y: number; width: number; height: number }
  cursor: CursorDemo
}

export type ComparisonImage = {
  /** The authored screenshot can have a different source URL in a comparison. */
  id?: string
  src: string
  alt: string
  width: number
  height: number
  /** Pin this many source pixels to the bottom when the empty band above can span the height difference. */
  footerHeight?: number
}

export type ComparisonPair = {
  before: ComparisonImage & { tint?: string }
  after: ComparisonImage & { hover?: ComparisonHover }
}

/** Clip one side of a divider over a full snapshot or a single row of dissolve tiles. */
export function clipComparisonSide(
  ctx: CanvasRenderingContext2D, outerX: number, topX: number, bottomX: number,
  topY: number, bottomY: number,
) {
  ctx.beginPath()
  ctx.moveTo(outerX, topY)
  ctx.lineTo(topX, topY)
  ctx.lineTo(bottomX, bottomY)
  ctx.lineTo(outerX, bottomY)
  ctx.closePath()
  ctx.clip()
}

/** Mirror the image layer's bottom-aligned backing and top-aligned body on canvas. */
export function drawComparisonImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  imageHeight = (image.naturalHeight * width) / image.naturalWidth,
) {
  const footer = Number(image.dataset?.footerHeight)
  if (!footer || imageHeight >= height) {
    ctx.drawImage(image, 0, 0, width, imageHeight)
    return
  }
  const body = image.naturalHeight - footer
  ctx.drawImage(image, 0, height - imageHeight, width, imageHeight)
  ctx.drawImage(image, 0, 0, image.naturalWidth, body, 0, 0, width, imageHeight * body / image.naturalHeight)
}

/** Width-normalized images reserve the full height of the taller side. */
export function comparisonFrame(pair: ComparisonPair) {
  const width = Math.max(pair.before.width, pair.after.width)
  return {
    width,
    height: Math.max(
      ...[pair.before, pair.after].map(
        image => (image.height * width) / image.width,
      ),
    ),
  }
}
