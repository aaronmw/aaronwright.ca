/** Media buttons stay clickable through small movements of the pointer. */
export function isMediaDrag(dx: number, dy: number) {
  return Math.hypot(dx, dy) > 6
}
