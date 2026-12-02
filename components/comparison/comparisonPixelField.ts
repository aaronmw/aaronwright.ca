/** Independent Before/After tile fades over the continuously clipped destination. */
export function createComparisonPixelField(
  width: number,
  height: number,
  cellSize: number,
  initialValue: number,
) {
  const columns = Math.ceil(width / cellSize)
  const rows = Math.ceil(height / cellSize)
  const cells = columns * rows
  // Keep both sides of a partially crossed tile alive during quick reversals.
  const sourceBefore = new Float32Array(cells * 2)
  const start = new Float64Array(cells * 2)
  const duration = new Float32Array(cells * 2)
  const detailFrom = new Float32Array(cells * 2)
  const detail = new Float32Array(cells * 2)
  const sourceTop = new Float64Array(cells * 2)
  const sourceBottom = new Float64Array(cells * 2)
  const active = new Set<number>()
  const position = (value: number) => (width * value) / 100
  let slope = 0
  let boundary = position(initialValue)

  function progress(index: number, now: number) {
    const fraction = Math.max(
      0,
      Math.min(1, (now - start[index]) / duration[index]),
    )
    return fraction * fraction * (3 - 2 * fraction)
  }
  function reset(value: number, nextSlope = 0) {
    slope = nextSlope
    active.clear()
    boundary = position(value)
  }
  function sweepRow(
    row: number,
    oldTop: number,
    oldBottom: number,
    newTop: number,
    newBottom: number,
    forward: boolean,
    now: number,
  ) {
    const left = Math.max(
      0,
      forward ? Math.min(oldTop, oldBottom) : Math.min(newTop, newBottom),
    )
    const right = Math.min(
      width,
      forward ? Math.max(newTop, newBottom) : Math.max(oldTop, oldBottom),
    )
    if (right <= left) return
    const low = Math.floor(left / cellSize)
    const high = Math.ceil(right / cellSize) - 1
    for (let column = low; column <= high; column++) {
      const order = forward ? column - low : high - column
      const coverage = Math.max(
        0,
        Math.min(
          1,
          ((oldTop + oldBottom) / 2 - column * cellSize) /
            Math.min(cellSize, width - column * cellSize),
        ),
      )
      const cell = row * columns + column
      const index = cell + (forward ? cells : 0)
      const continuing =
        active.has(index) && now < start[index] + duration[index]
      // Preserve the progress of this side; the opposite effect owns its
      // own progress and is clipped to the other side of the divider.
      const currentDetail = continuing
        ? detailFrom[index] + (1 - detailFrom[index]) * progress(index, now)
        : 0
      if (!continuing) {
        sourceBefore[index] = coverage
        sourceTop[index] = oldTop
        sourceBottom[index] = oldBottom
      } else {
        const extend = forward ? Math.min : Math.max
        sourceTop[index] = extend(sourceTop[index], oldTop)
        sourceBottom[index] = extend(sourceBottom[index], oldBottom)
      }
      const seed =
        Math.imul(cell + 1, 374761393) ^ (forward ? 668265263 : 1274126177)
      const noise =
        (Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0) / 4294967295
      const timing =
        (Math.imul(seed ^ (seed >>> 16), 1597334677) >>> 0) / 4294967295
      start[index] = now + Math.min(48, order * 3) + noise * 42
      // Bias toward the normal duration, with a sparse tail reaching 2×.
      duration[index] = ((180 + timing * 80) / 0.4) * (1 + timing ** 8)
      detailFrom[index] = detail[index] = currentDetail
      active.add(index)
    }
  }
  return {
    columns,
    rows,
    sampleWidth: Math.ceil(width),
    cellSize,
    get active() {
      return active.size > 0
    },
    reset,
    forEachActive(
      visit: (
        column: number,
        row: number,
        before: number,
        detail: number,
        left: number,
        width: number,
        revealingBefore: boolean,
        clip?: {
          leftTop: number
          leftBottom: number
          rightTop: number
          rightBottom: number
        },
      ) => void,
    ) {
      active.forEach(index => {
        const cell = index % cells
        const column = cell % columns
        const row = Math.floor(cell / columns)
        const revealingBefore = index >= cells
        const top = boundary + slope * (row * cellSize - height / 2)
        const bottom =
          boundary +
          slope * (Math.min(height, (row + 1) * cellSize) - height / 2)
        const leftTop = revealingBefore ? sourceTop[index] : top
        const leftBottom = revealingBefore ? sourceBottom[index] : bottom
        const rightTop = revealingBefore ? top : sourceTop[index]
        const rightBottom = revealingBefore ? bottom : sourceBottom[index]
        const left = Math.max(column * cellSize, Math.min(leftTop, leftBottom))
        const right = Math.min(
          width,
          (column + 1) * cellSize,
          Math.max(rightTop, rightBottom),
        )
        if (right <= left || (rightTop <= leftTop && rightBottom <= leftBottom))
          return
        visit(
          column,
          row,
          sourceBefore[index],
          detail[index],
          left,
          right - left,
          revealingBefore,
          Math.max(leftTop, leftBottom) <= left &&
            Math.min(rightTop, rightBottom) >= right
            ? undefined
            : {
                leftTop,
                leftBottom,
                rightTop,
                rightBottom,
              },
        )
      })
    },
    move(value: number, now: number, nextSlope = 0) {
      const next = position(value)
      if (next === boundary && nextSlope === slope) return
      for (let row = 0; row < rows; row++) {
        const top = row * cellSize - height / 2
        const bottom = Math.min(height, (row + 1) * cellSize) - height / 2
        const oldTop = boundary + slope * top
        const oldBottom = boundary + slope * bottom
        const newTop = next + nextSlope * top
        const newBottom = next + nextSlope * bottom
        if (newTop > oldTop || newBottom > oldBottom)
          sweepRow(row, oldTop, oldBottom, newTop, newBottom, true, now)
        if (newTop < oldTop || newBottom < oldBottom)
          sweepRow(row, oldTop, oldBottom, newTop, newBottom, false, now)
      }
      boundary = next
      slope = nextSlope
    },
    advance(now: number) {
      active.forEach(index => {
        detail[index] =
          detailFrom[index] + (1 - detailFrom[index]) * progress(index, now)
        if (now >= start[index] + duration[index]) active.delete(index)
      })
      return active.size > 0
    },
  }
}
