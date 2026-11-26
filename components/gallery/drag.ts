/** Mouse-only gesture state. Native touch scrolling keeps its own momentum. */
export function createGalleryDrag() {
  let gesture: {
    id: number
    x: number
    left: number
    dragging: boolean
  } | null = null
  let suppressClick = false
  return {
    start(id: number, x: number, left: number) {
      if (gesture) return false
      suppressClick = false
      gesture = { id, x, left, dragging: false }
      return true
    },
    move(id: number, x: number) {
      if (!gesture || gesture.id !== id) return null
      const delta = x - gesture.x
      if (!gesture.dragging && Math.abs(delta) <= 6) return null
      gesture.dragging = true
      suppressClick = true
      return gesture.left - delta
    },
    end(id?: number) {
      if (!gesture || (id !== undefined && gesture.id !== id)) return false
      const dragged = gesture.dragging
      gesture = null
      return dragged
    },
    consumeClick() {
      const suppressed = suppressClick
      suppressClick = false
      return suppressed
    },
    get pointerId() {
      return gesture?.id ?? null
    },
  }
}
