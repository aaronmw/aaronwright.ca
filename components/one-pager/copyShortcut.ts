import { useEffect, useRef, type MouseEvent } from 'react'

export const copyEditShortcut = 'Meta+E'

export const copyControlSelector = 'a, button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable=false]), [role=button], [role=link]'

export function isPlainClick(event: MouseEvent<HTMLElement>) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
}

/** Give a second click on editable copy time to start editing instead. */
export function useDeferredCopyClick() {
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function cancel() {
    clearTimeout(pending.current)
    pending.current = undefined
  }
  useEffect(() => cancel, [])
  return {
    cancel,
    defer(action: () => void) {
      cancel()
      pending.current = setTimeout(action, 500)
    },
  }
}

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
