'use client'

import { cn } from '@/lib/cn'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  getPanelLauncherProps,
  getPanelSurface,
  mountPanel,
  type Panel,
} from '@aaronmw/dev-panel'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { canCopyChanges, type PanelProps } from './devPanelFields'
import { onePagerGroups } from './projects'
import styles from './DevPanel.module.css'

export function DevPanel(props: PanelProps) {
  const id = useId()
  const launcher = getPanelLauncherProps(id, 'Project development tools')
  const host = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const panel = useRef<Panel | null>(null)
  const [groupState] = useState(() => new Map([['design', false], ['project-order', false]]))
  const [open, setOpen] = useState(false)
  const model = useRef(props)
  useLayoutEffect(() => {
    model.current = props
  })
  useLayoutEffect(() => {
    panel.current?.refresh()
  }, [props.changes, open])
  const { viewer, tuning, readiness, controls } = props
  // Sortable list headings are set at mount. Moves only refresh the list rows.
  const categoryTitles = JSON.stringify(onePagerGroups.map(group => props.changes.groups?.[group.id]?.title))
  useLayoutEffect(() => {
    const root = host.current
    if (!root || !controls) return
    const popover = surface.current!
    let mounted = true
    const instance = mountPanel(root, {
      title: 'Developer tools',
      groupState,
      fields: controls.fields,
      reset: controls.reset,
      responsive: controls.responsive,
      tuning,
      readiness,
      copyChanges: {
        defaults: () => ({}),
        current: () => model.current.changes,
      },
      canCopy: () => canCopyChanges(model.current),
      onScreenshotChange(hidden) {
        if (!mounted) return
        if (trigger.current) {
          trigger.current.hidden = hidden
          trigger.current.toggleAttribute('data-dev-screenshot', hidden)
        }
        if (hidden) popover.hidePopover()
        else popover.showPopover()
      },
    })
    panel.current = instance
    return () => {
      mounted = false
      panel.current = null
      instance.dispose()
    }
  }, [tuning, readiness, controls, groupState, categoryTitles])
  // The main panel and the portaled tuning controls can be open together.
  useEffect(() => {
    if (!open) return
    const popover = surface.current!
    const outside = (event: PointerEvent) => {
      const target = event.target
      if (
        !(target instanceof Element) ||
        getPanelSurface(target) ||
        surface.current?.contains(target) ||
        trigger.current?.contains(target)
      )
        return
      if (popover.hasAttribute('data-dp-detached')) return
      surface.current?.hidePopover()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing)
        return
      surface.current?.hidePopover()
      trigger.current?.focus({ preventScroll: true })
      event.preventDefault()
      event.stopPropagation()
    }
    const outsideKey = (event: KeyboardEvent) => {
      const target = event.target
      if (!(target instanceof Node) || popover.contains(target) || getPanelSurface(target)) return
      if (target instanceof Element && target.closest('[popover], [data-annotation-editor-surface]')) return
      escape(event)
    }
    document.addEventListener('pointerdown', outside, true)
    // Fields and menus get first use of Escape inside; outside, precede the lightbox.
    popover.addEventListener('keydown', escape)
    document.addEventListener('keydown', outsideKey, viewer)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      popover.removeEventListener('keydown', escape)
      document.removeEventListener('keydown', outsideKey, viewer)
    }
  }, [open, viewer])
  return (
    <>
      <MosaicViewerButton
        {...launcher}
        buttonRef={node => {
          trigger.current = node
        }}
        action="settings"
        className={cn(styles.gear, 'z-4')}
        data-mosaic-dev-trigger
        data-viewer-chrome={viewer || undefined}
      />
      <aside
        id={id}
        ref={surface}
        className={cn(styles.panel, 'dp-panel-host m-0')}
        popover="manual"
        data-dev-panel
        aria-label="Developer tools"
        onToggle={event => {
          if (event.target !== event.currentTarget) return
          const visible = event.currentTarget.matches(':popover-open')
          setOpen(visible)
        }}
      >
        <div ref={host} className="flex min-h-0 min-w-0 flex-col" />
      </aside>
    </>
  )
}
