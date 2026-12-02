'use client'

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { mountPanel, type Field, type Panel } from '@aaronmw/dev-panel'
import '@aaronmw/dev-panel/style.css'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { PortfolioIcon } from '../portfolio/presentation/PortfolioIcon'
import { devPanelFields, type PanelProps } from './devPanelFields'
import styles from './DevPanel.module.css'

type Props = PanelProps & {
  annotations?: ReactNode
  video?: ReactNode
  editing?: boolean
  drawing?: boolean
  closeEditor?: () => void
}

function EditorSection({
  label,
  children,
  onClose,
}: {
  label: string
  children: ReactNode
  onClose?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <details
      className="dp-group"
      onToggle={event => {
        const visible = event.currentTarget.open
        setOpen(visible)
        if (!visible) onClose?.()
      }}
    >
      <summary className="dp-summary">{label}</summary>
      {open && children}
    </details>
  )
}

export function DevPanel(props: Props) {
  const id = useId()
  const host = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const panel = useRef<Panel | null>(null)
  const [open, setOpen] = useState(false)
  const [annotationsHost, setAnnotationsHost] = useState<HTMLElement | null>(
    null,
  )
  const [videoHost, setVideoHost] = useState<HTMLElement | null>(null)
  const model = useRef(props)
  useLayoutEffect(() => {
    model.current = props
  })
  useLayoutEffect(() => {
    panel.current?.refresh()
  }, [props.changes, open])
  const { cards, viewer } = props
  const hasAnnotations = Boolean(props.annotations)
  const hasVideo = Boolean(props.video)
  useLayoutEffect(() => {
    if (!host.current) return
    const popover = surface.current!
    let mounted = true
    const fields = devPanelFields(model.current)
    function slot(
      id: string,
      label: string,
      mount: (node: HTMLElement | null) => void,
    ): Field {
      return {
        kind: 'custom',
        id,
        label,
        mount(node) {
          mount(node)
          return { dispose: () => mount(null) }
        },
      }
    }
    if (hasAnnotations)
      fields.push(slot('annotations', 'Annotations', setAnnotationsHost))
    if (hasVideo) fields.push(slot('card-video', 'Card video', setVideoHost))
    const instance = mountPanel(host.current, {
      title: 'Developer tools',
      fields,
      snapshot: () => model.current.changes,
      canCopy: () => Boolean(model.current.changes),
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
  }, [viewer, cards, hasAnnotations, hasVideo])
  // Media is an editor input, outside the popover. Keep native light dismissal
  // on the homepage and allow viewer authoring gestures through to their target.
  useEffect(() => {
    if (!open || !viewer) return
    const outside = (event: PointerEvent) => {
      const target = event.target
      if (
        !(target instanceof Element) ||
        surface.current?.contains(target) ||
        trigger.current?.contains(target)
      )
        return
      if (model.current.editing) return
      surface.current?.hidePopover()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing)
        return
      if (model.current.editing) {
        // The form and the canvas own their Save/Cancel and draw-only Escape.
        if (
          event.target instanceof Element &&
          event.target.closest(
            '[data-annotation-editor], [data-annotation-editor-surface]',
          )
        )
          return
        model.current.closeEditor?.()
      } else {
        surface.current?.hidePopover()
        trigger.current?.focus({ preventScroll: true })
      }
      event.preventDefault()
      event.stopPropagation()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open, viewer])
  return (
    <div {...stopNavigationEventsPropagation()}>
      <MosaicViewerButton
        buttonRef={node => {
          trigger.current = node
        }}
        label="Project development tools"
        className={styles.gear}
        popoverTarget={id}
        data-mosaic-dev-trigger
      >
        <PortfolioIcon name="settings" />
      </MosaicViewerButton>
      <aside
        id={id}
        ref={surface}
        className={styles.panel}
        popover={viewer ? 'manual' : 'auto'}
        data-drawing={props.drawing || undefined}
        data-dev-panel
        aria-label="Developer tools"
        onToggle={event => {
          if (event.target !== event.currentTarget) return
          const visible = event.currentTarget.matches(':popover-open')
          setOpen(visible)
          if (!visible) model.current.closeEditor?.()
        }}
      >
        <div ref={host} />
        {open &&
          annotationsHost &&
          createPortal(
            <EditorSection
              label="Annotations"
              onClose={props.closeEditor}
            >
              {props.annotations}
            </EditorSection>,
            annotationsHost,
          )}
        {open &&
          videoHost &&
          createPortal(
            <EditorSection label="Card video">{props.video}</EditorSection>,
            videoHost,
          )}
      </aside>
    </div>
  )
}
