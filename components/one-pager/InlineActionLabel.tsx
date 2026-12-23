'use client'

import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import type { ButtonLabelSource } from '@aaronmw/dev-panel/element-tuning'
import { useButtonFaceTarget } from './useButtonFaceTarget'
import { copyEditShortcut, isCopyEditShortcut, isPlainClick, useDeferredCopyClick } from './copyShortcut'
import { copyCaretAtClick } from './copyCaret'
import type { RenderCopyAction } from './PageCopy'
import { InlineCopyEditor } from './InlineNote'

/** A link must wait for the second mouse click before following its destination. */
export function InlineActionLabel({
  source,
  label,
  render,
  targetId,
}: {
  targetId: string
  source: ButtonLabelSource
  label: string
  render: RenderCopyAction
}) {
  const value = useSyncExternalStore(source.subscribe, source.getText, source.getText)
  type Session = ReturnType<ButtonLabelSource['beginEdit']> & { caret?: number }
  const [editing, setEditing] = useState<Session | null>(null)
  function edit(event?: MouseEvent<HTMLElement>) {
    const session = source.beginEdit()
    setEditing({ ...session, caret: event && copyCaretAtClick(event, session.source) })
  }
  const action = useRef<HTMLElement>(null)
  const {
    ref: bind,
    face,
    attributes,
  } = useButtonFaceTarget(targetId, () => {
    if (action.current && !editing) edit()
  })
  const actionRef = useCallback(
    (node: HTMLElement | null) => {
      action.current = node
      return bind(node)
    },
    [bind],
  )
  const { cancel: clearClick, defer } = useDeferredCopyClick()
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      action.current?.focus({ preventScroll: true })
    }
  }, [editing])

  const editor = editing && (
    <InlineCopyEditor
      label={label}
      {...editing}
      live={false}
      selectOnFocus
      finish={focus => {
        restoreFocus.current = focus
        setEditing(null)
      }}
    />
  )
  function editableClick(event: MouseEvent<HTMLElement>) {
    return event.currentTarget.tagName === 'A' ||
      (event.target instanceof Element && Boolean(event.target.closest('[data-copy-label]')))
  }
  return render(
    value,
    {
      ...attributes,
      ref: actionRef,
      'aria-keyshortcuts': `F2 ${copyEditShortcut}`,
      onMouseDown(event) {
        if (event.detail === 2 && isPlainClick(event)) clearClick()
      },
      onClick(event) {
        clearClick()
        if (editing || !event.detail || !isPlainClick(event) || !editableClick(event)) return
        event.preventDefault()
        if (event.detail === 1) {
          const control = event.currentTarget
          defer(() => control.click())
        }
      },
      onDoubleClick(event) {
        if (editing || !isPlainClick(event) || !editableClick(event)) return
        event.preventDefault()
        clearClick()
        edit(event)
      },
      onKeyDown(event) {
        const f2 = event.key === 'F2' && !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey
        if (editing || event.defaultPrevented || event.nativeEvent.isComposing ||
          (!f2 && !isCopyEditShortcut(event.nativeEvent))) return
        event.preventDefault()
        event.stopPropagation()
        clearClick()
        edit()
      },
    },
    face,
    editor,
  )
}
