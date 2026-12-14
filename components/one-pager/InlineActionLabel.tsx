'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { useButtonFaceTarget } from './useButtonFaceTarget'
import { copyEditShortcut, isCopyEditShortcut } from './copyShortcut'
import { copyCaretAtClick } from './copyCaret'
import type { RenderCopyAction } from './PageCopy'
import { InlineCopyEditor } from './InlineNote'

function isPlainClick(event: MouseEvent<HTMLElement>) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
}

/** A link must wait for the second mouse click before following its destination. */
export function InlineActionLabel({
  value,
  source,
  label,
  change,
  render,
  targetId,
}: {
  targetId: string
  source: string
  value: string
  label: string
  change: (value: string) => void
  render: RenderCopyAction
}) {
  const [editing, setEditing] = useState<{ caret?: number } | null>(null)
  const action = useRef<HTMLElement>(null)
  const {
    ref: bind,
    face,
    attributes,
  } = useButtonFaceTarget(targetId, () => {
    if (action.current) setEditing({})
  })
  const actionRef = useCallback(
    (node: HTMLElement | null) => {
      action.current = node
      return bind(node)
    },
    [bind],
  )
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const restoreFocus = useRef(false)
  function clearClick() {
    clearTimeout(pending.current)
    pending.current = undefined
  }
  useEffect(() => clearClick, [])
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      action.current?.focus({ preventScroll: true })
    }
  }, [editing])

  const editor = editing && (
    <InlineCopyEditor
      label={label}
      source={value}
      caret={editing.caret}
      selectOnFocus
      change={change}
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
    value.trim() ? value : source,
    {
      ...attributes,
      ref: actionRef,
      'aria-keyshortcuts': copyEditShortcut,
      onMouseDown(event) {
        if (event.detail === 2 && isPlainClick(event)) clearClick()
      },
      onClick(event) {
        clearClick()
        if (editing || !event.detail || !isPlainClick(event) || !editableClick(event)) return
        event.preventDefault()
        if (event.detail === 1) {
          const control = event.currentTarget
          pending.current = setTimeout(() => control.click(), 500)
        }
      },
      onDoubleClick(event) {
        if (editing || !isPlainClick(event) || !editableClick(event)) return
        event.preventDefault()
        clearClick()
        setEditing({ caret: copyCaretAtClick(event, value) })
      },
      onKeyDown(event) {
        if (editing || !isCopyEditShortcut(event.nativeEvent)) return
        event.preventDefault()
        event.stopPropagation()
        clearClick()
        setEditing({})
      },
    },
    face,
    editor,
  )
}
