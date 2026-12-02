export const defaultDividerAngle = 0
export const defaultDividerHitboxWidth = 100

export type ComparisonImage = {
  src: string
  alt: string
  width: number
  height: number
}

export type ComparisonPair = {
  before: ComparisonImage & { tint?: string }
  after: ComparisonImage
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

/** Width-normalized images retain every pixel, with white below the shorter one. */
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
