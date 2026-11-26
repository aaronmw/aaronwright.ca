export type ComparisonImage = {
  src: string
  alt: string
  width: number
  height: number
}

export type ComparisonPair = {
  before: ComparisonImage
  after: ComparisonImage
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
