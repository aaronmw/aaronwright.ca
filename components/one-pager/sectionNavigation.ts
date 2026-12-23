const sectionSelector = '[data-one-pager-section]'
export const sectionNavigationProps = {
  tabIndex: 0,
  'data-one-pager-section': '',
  'aria-keyshortcuts': 'ArrowUp ArrowDown',
} as const

/** Prefer the section at the reading position. In a gap, use the largest visible section. */
export function visibleSectionIndex(bounds: { top: number; bottom: number }[], height: number, inset = 0) {
  const centre = (height + inset) / 2
  const centered = bounds.findIndex(({ top, bottom }) => top <= centre && bottom >= centre && bottom > top)
  if (centered >= 0) return centered
  let best = -1
  let mostVisible = -1
  let nearest = Infinity
  bounds.forEach(({ top, bottom }, index) => {
    const visible = Math.max(0, Math.min(bottom, height) - Math.max(top, inset))
    const distance = Math.abs((top + bottom) / 2 - centre)
    if (visible > mostVisible || (visible === mostVisible && distance < nearest)) {
      best = index
      mostVisible = visible
      nearest = distance
    }
  })
  return best
}

export function observeSectionNavigation(main: HTMLElement) {
  const doc = main.ownerDocument
  const win = doc.defaultView!
  const events = new AbortController()
  const { signal } = events
  let current: HTMLElement | null = null
  let frame = 0

  function select(section: HTMLElement, block: ScrollLogicalPosition = 'center') {
    current = section
    win.cancelAnimationFrame(frame)
    frame = win.requestAnimationFrame(() => {
      if (current !== section || !section.contains(doc.activeElement) || main.closest('[inert]')) return
      section.scrollIntoView({ block, inline: 'nearest', behavior: 'auto' })
    })
  }

  function forget() {
    current = null
  }
  function readingInset() {
    // The category links share the identity row in short landscape windows.
    const pinned = main.querySelector('[data-project-nav-slot][data-stuck]')
    return Math.max(
      pinned?.querySelector('[data-one-pager-compact-bar]')?.getBoundingClientRect().bottom ?? 0,
      pinned?.querySelector('nav')?.getBoundingClientRect().bottom ?? 0,
    )
  }
  main.addEventListener('focusin', event => {
    forget()
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    // After a modal closes, WebKit can focus the fragment without scrolling.
    // Its scroll margin already puts the first project below the sticky header.
    if (target.matches('[data-project-group-anchor]')) return select(target, 'start')
    if (!target.matches(':focus-visible')) return
    if (target.matches(sectionSelector)) select(target)
    else if (target.matches('button[data-mosaic-project]')) {
      const section = target.closest<HTMLElement>(sectionSelector)
      if (section) select(section)
    }
  }, { signal })
  // WebKit can also stop a fragment scroll partway through after a modal
  // closes. Correct it once, only while the original fragment still has focus.
  doc.addEventListener('scrollend', () => {
    const anchor = current
    if (!anchor?.matches('[data-project-group-anchor]:target') || anchor !== doc.activeElement) return
    forget()
    if (main.closest('[inert]')) return
    const { top } = anchor.getBoundingClientRect()
    if (top < readingInset() || top >= win.innerHeight)
      anchor.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' })
  }, { signal })
  // Manual scrolling can leave DOM focus on a project that's now far offscreen.
  win.addEventListener('wheel', forget, { passive: true, signal })
  win.addEventListener('pointerdown', forget, { passive: true, signal })
  win.addEventListener('keydown', event => {
    if (['PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) forget()
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    if (event.defaultPrevented || event.isComposing) return
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.target
    if (!(target instanceof HTMLElement) || main.closest('[inert]')) return
    if (target !== doc.body && target !== doc.documentElement && !main.contains(target)) return
    if (main.querySelector(':popover-open:not([role="tooltip"]), dialog[open]') || target.isContentEditable) return
    if (target.closest('input, textarea, select, video, audio, [role="slider"], [role="spinbutton"], [role="tablist"], [role="listbox"]')) return

    const sections = Array.from(main.querySelectorAll<HTMLElement>(sectionSelector))
    const index = current?.contains(target) ? sections.indexOf(current) : -1
    const next = index < 0
      ? visibleSectionIndex(sections.map(section => section.getBoundingClientRect()), win.innerHeight, readingInset())
      : index + (event.key === 'ArrowDown' ? 1 : -1)
    event.preventDefault()
    const section = sections[next]
    if (!section) return
    if (doc.activeElement === section) select(section)
    else section.focus({ preventScroll: true })
  }, { capture: true, signal })
  return () => {
    events.abort()
    win.cancelAnimationFrame(frame)
  }
}
