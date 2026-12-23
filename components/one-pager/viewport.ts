export type VisibleCard = { index: number; top: number; bottom: number }

export function nearestViewportCard(cards: VisibleCard[], height: number) {
  let selected: number | null = null
  let distance = Infinity
  for (const card of cards) {
    if (card.bottom <= 0 || card.top >= height) continue
    const next = Math.abs((card.top + card.bottom) / 2 - height / 2)
    if (next < distance) {
      selected = card.index
      distance = next
    }
  }
  return selected
}

export function activeOnePagerIndex(
  center: number | null,
  hovered: number | null,
  focused: number | null,
) {
  return focused ?? hovered ?? center
}

export type ViewportSelection = {
  center: number | null
  visible: number[]
  near: ReadonlySet<number>
}

/** One read batch per frame; visibility narrows reads to cards intersecting the viewport. */
export function observeOnePagerViewport(
  root: HTMLElement,
  change: (selection: ViewportSelection) => void,
) {
  const cards = Array.from(
    root.querySelectorAll<HTMLElement>('[data-gallery-slot]'),
  )
  // The links can move into the identity bar without moving this sticky threshold.
  const nav = root.querySelector<HTMLElement>(':scope > [data-project-nav-slot]')!
  const stickyInset = getComputedStyle(nav)
  const intersecting = new Set<HTMLElement>()
  // Keep covers mounted after their first approach, even when scrolling back.
  const near = new Set<number>()
  let frame = 0
  let previous = ''
  function update() {
    frame = 0
    const rects = Array.from(intersecting)
      .map(card => {
        const { top, bottom } = card.getBoundingClientRect()
        return { index: Number(card.dataset.gallerySlot), top, bottom }
      })
      .filter(card => card.bottom > 0 && card.top < innerHeight)
    const center = nearestViewportCard(rects, innerHeight)
    const visible = rects.map(card => card.index).sort((a, b) => a - b)
    const distanceFromInset = nav.getBoundingClientRect().top - parseFloat(stickyInset.top)
    nav.toggleAttribute('data-stuck', Math.abs(distanceFromInset) < 0.5)
    const key = `${center}:${visible.join(',')}:${near.size}`
    if (key === previous) return
    previous = key
    change({ center, visible, near: new Set(near) })
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update)
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = entry.target as HTMLElement
      if (entry.isIntersecting) {
        intersecting.add(card)
        near.add(Number(card.dataset.gallerySlot))
      } else intersecting.delete(card)
    }
    schedule()
  }, { rootMargin: '800px 0px' })
  cards.forEach(card => observer.observe(card))
  const resize = new ResizeObserver(schedule)
  resize.observe(root)
  const header = root.closest('main')?.querySelector('[data-one-pager-compact-bar]')
  if (header) resize.observe(header)
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  return () => {
    observer.disconnect()
    resize.disconnect()
    nav.removeAttribute('data-stuck')
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
  }
}
