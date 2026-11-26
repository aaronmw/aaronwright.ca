/** Average every rendered pixel in each logo-sized cell, including edge cells. */
export function comparisonPixelAverages(
  image: Pick<ImageData, 'data' | 'width' | 'height'>,
  cellSize: number,
  columns = Math.ceil(image.width / cellSize),
  rows = Math.ceil(image.height / cellSize),
) {
  const { data, width, height } = image
  const colors = new Uint8ClampedArray(columns * rows * 3)
  for (let row = 0; row < rows; row++) {
    const top = Math.floor(row * cellSize)
    const bottom =
      row === rows - 1
        ? height
        : Math.min(height, Math.floor((row + 1) * cellSize))
    for (let column = 0; column < columns; column++) {
      const left = Math.floor(column * cellSize)
      const right =
        column === columns - 1
          ? width
          : Math.min(width, Math.floor((column + 1) * cellSize))
      let red = 0,
        green = 0,
        blue = 0
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const index = (y * width + x) * 4
          red += data[index]
          green += data[index + 1]
          blue += data[index + 2]
        }
      }
      const count = (right - left) * (bottom - top)
      const index = (row * columns + column) * 3
      colors[index] = Math.round(red / count)
      colors[index + 1] = Math.round(green / count)
      colors[index + 2] = Math.round(blue / count)
    }
  }
  return colors
}
