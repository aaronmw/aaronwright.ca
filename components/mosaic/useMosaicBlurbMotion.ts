import {
  useLayoutEffect,
  useImperativeHandle,
  useRef,
  useState,
  useCallback,
  type Ref,
} from 'react'
import { createBlurbMotion } from './blurbMotion'
import { useMosaicRectangleRefs } from './MosaicRectangleInk'
import type { NotesExitHandle, NotesPresentation } from './notesPresentation'

export function useMosaicBlurbMotion(
  visible: boolean,
  present: boolean,
  {
    presentation = 'default',
    closing = false,
    placement = '',
    exitRef,
  }: {
    presentation?: NotesPresentation
    closing?: boolean
    placement?: string
    exitRef?: Ref<NotesExitHandle>
  } = {},
) {
  const { readInk, bindings } = useMosaicRectangleRefs()
  const layer = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const control = useRef<HTMLButtonElement>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const controlRef = useCallback((node: HTMLButtonElement | null) => {
    control.current = node
  }, [])
  const motion = useRef<ReturnType<typeof createBlurbMotion> | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [settledCollapsed, setSettledCollapsed] = useState(false)
  const [animating, setAnimating] = useState(true)
  const requested = useRef(true)
  const appeared = useRef(false)
  const previousPlacement = useRef(placement)
  const wasClosing = useRef(closing)
  useImperativeHandle(
    exitRef,
    () => ({
      prepareExit: signal =>
        motion.current?.prepareExit(signal) ?? Promise.resolve(),
    }),
    [],
  )
  useLayoutEffect(() => {
    if (!visible || !present) return
    const nodes = readInk()
    if (
      !nodes ||
      !layer.current ||
      !panel.current ||
      !control.current ||
      !anchor.current
    )
      return
    motion.current = createBlurbMotion(
      {
        ...nodes,
        layer: layer.current,
        panel: panel.current,
        content: content.current ?? undefined,
        toggle: control.current,
        anchor: anchor.current,
      },
      {
        expanded: requested.current,
        intro: presentation === 'gallery' || !appeared.current,
        presentation,
        onMoving: () => setAnimating(true),
        onSettled: expanded => {
          appeared.current = true
          setSettledCollapsed(!expanded)
          setAnimating(false)
        },
      },
    )
    return () => {
      motion.current?.dispose()
      motion.current = null
    }
  }, [visible, present, readInk, presentation])
  useLayoutEffect(() => {
    if (previousPlacement.current !== placement) motion.current?.settle()
    previousPlacement.current = placement
  }, [placement])
  useLayoutEffect(() => {
    if (wasClosing.current && !closing)
      motion.current?.setExpanded(requested.current)
    wasClosing.current = closing
  }, [closing])
  useLayoutEffect(() => {
    // The viewport-flush panel covers its collapsed toggle. Move keyboard focus
    // to the panel's minimize action once the entrance makes it interactive.
    if (
      presentation === 'gallery' &&
      visible &&
      !closing &&
      !collapsed &&
      !animating &&
      document.activeElement === control.current
    )
      panel.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [presentation, visible, closing, collapsed, animating])
  return {
    bindings,
    layer,
    panel,
    content,
    control: controlRef,
    anchor,
    collapsed,
    toggleTabIndex: presentation === 'gallery' && !collapsed ? -1 : undefined,
    settledCollapsed,
    animating,
    toggle() {
      if (!visible || closing || !motion.current) return
      requested.current = !requested.current
      if (!requested.current && panel.current?.contains(document.activeElement))
        control.current?.focus({ preventScroll: true })
      setCollapsed(!requested.current)
      motion.current.setExpanded(requested.current)
    },
  }
}
