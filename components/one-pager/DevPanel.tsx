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
  mountPanel,
  type Panel,
} from '@aaronmw/dev-panel'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { devPanelFields, type PanelProps } from './devPanelFields'
import { isTuningPopupTarget } from './tuningTargets'
import styles from './DevPanel.module.css'

export function DevPanel(props: PanelProps) {
  const id = useId()
  const launcher = getPanelLauncherProps(id, 'Project development tools')
  const host = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const panel = useRef<Panel | null>(null)
  const disclosures = useRef(new Map<string, boolean>())
  const [open, setOpen] = useState(false)
  const model = useRef(props)
  useLayoutEffect(() => {
    model.current = props
  })
  useLayoutEffect(() => {
    panel.current?.refresh()
  }, [props.changes, open])
  const { cards, viewer, tuning, readiness, design } = props
  useLayoutEffect(() => {
    const root = host.current
    if (!root) return
    const popover = surface.current!
    let mounted = true
    const instance = mountPanel(root, {
      title: 'Developer tools',
      fields: devPanelFields({ cards, design }),
      tuning,
      readiness,
      copyChanges: {
        defaults: () => ({}),
        current: () => model.current.changes,
      },
      canCopy: () => Boolean(
        Object.keys(model.current.changes).length || Object.keys(tuning?.getChanges() ?? {}).length,
      ),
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
    const groups = Array.from(root.querySelectorAll<HTMLDetailsElement>('[data-field-id] > details'))
    for (const group of groups) {
      const key = group.parentElement!.dataset.fieldId!
      group.open = disclosures.current.get(key) ?? (key !== 'design' && group.open)
    }
    return () => {
      mounted = false
      for (const group of groups) disclosures.current.set(group.parentElement!.dataset.fieldId!, group.open)
      panel.current = null
      instance.dispose()
    }
  }, [cards, tuning, readiness, design])
  // The main panel and the portaled tuning controls can be open together.
  useEffect(() => {
    if (!open) return
    const popover = surface.current!
    const outside = (event: PointerEvent) => {
      const target = event.target
      if (
        !(target instanceof Element) ||
        isTuningPopupTarget(target) ||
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
      if (!(target instanceof Node) || popover.contains(target) || isTuningPopupTarget(target)) return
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
        className={cn(styles.panel, 'dp-panel-host m-0 overflow-auto overscroll-contain p-0')}
        popover="manual"
        data-dev-panel
        data-interactive-pop="off"
        aria-label="Developer tools"
        onToggle={event => {
          if (event.target !== event.currentTarget) return
          const visible = event.currentTarget.matches(':popover-open')
          setOpen(visible)
        }}
      >
        <div ref={host} />
      </aside>
    </>
  )
}
