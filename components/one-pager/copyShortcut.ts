export const copyEditShortcut = 'Meta+E'

export function isCopyEditShortcut(event: KeyboardEvent) {
  return (
    event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    !event.defaultPrevented &&
    !event.isComposing &&
    event.key.toLowerCase() === 'e'
  )
}
