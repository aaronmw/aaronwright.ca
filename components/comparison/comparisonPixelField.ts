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
  const sourceBoundary = new Float64Array(cells * 2)
  const active = new Set<number>()
  const position = (value: number) =>
    Math.max(0, Math.min(width, (width * value) / 100))
  let boundary = position(initialValue)

  function progress(index: number, now: number) {
    const fraction = Math.max(
      0,
      Math.min(1, (now - start[index]) / duration[index]),
    )
    return fraction * fraction * (3 - 2 * fraction)
  }
  function reset(value: number) {
    active.clear()
    boundary = position(value)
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
      ) => void,
    ) {
      active.forEach(index => {
        const cell = index % cells
        const column = cell % columns
        const row = Math.floor(cell / columns)
        const revealingBefore = index >= cells
        // Affect only the region the rigid divider has actually crossed.
        const left = Math.max(
          column * cellSize,
          revealingBefore ? sourceBoundary[index] : boundary,
        )
        const right = Math.min(
          width,
          (column + 1) * cellSize,
          revealingBefore ? boundary : sourceBoundary[index],
        )
        if (right <= left) return
        visit(
          column,
          row,
          sourceBefore[index],
          detail[index],
          left,
          right - left,
          revealingBefore,
        )
      })
    },
    move(value: number, now: number) {
      const next = position(value)
      if (next === boundary) return
      const low = Math.min(
        columns - 1,
        Math.floor(Math.min(boundary, next) / cellSize),
      )
      const high = Math.min(
        columns - 1,
        Math.ceil(Math.max(boundary, next) / cellSize) - 1,
      )
      const forward = next > boundary
      for (let column = low; column <= high; column++) {
        const order = forward ? column - low : high - column
        const coverage = Math.max(
          0,
          Math.min(
            1,
            (boundary - column * cellSize) /
              Math.min(cellSize, width - column * cellSize),
          ),
        )
        for (let row = 0; row < rows; row++) {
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
            sourceBoundary[index] = boundary
          } else {
            sourceBoundary[index] = forward
              ? Math.min(sourceBoundary[index], boundary)
              : Math.max(sourceBoundary[index], boundary)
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
      boundary = next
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
