'use client'

import { cn } from '@/lib/cn'
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { captureCopyParagraphGaps, mountCopyEditor, type MountCopyEditorOptions } from '@aaronmw/dev-panel/editable-copy'
import { copyCaretAtClick, copyNoWrapRanges } from './copyCaret'
import { PortfolioInlineMarkdown, PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import { useTuningTarget } from './tuningTargets'
import { copyEditShortcut, isCopyEditShortcut } from './copyShortcut'
import styles from './InlineNote.module.css'

export function InlineNote({
  label,
  source,
  preview,
  change,
  children,
  compact = false,
  inline = false,
  targetId,
}: {
  children?: ReactNode
  compact?: boolean
  inline?: boolean
  targetId?: string
  label: string
  source: string
  preview: string
  change: (value: string) => void
}) {
  const { ref: bind, ...target } = useTuningTarget(targetId)
  const [editing, setEditing] = useState<Pick<MountCopyEditorOptions, 'caret' | 'noWrapRanges' | 'paragraphGaps'> | null>(null)
  const element = useRef<HTMLElement | null>(null)
  const previewRef = useCallback((node: HTMLElement | null) => {
    element.current = node
    return bind?.(node)
  }, [bind])
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      element.current?.focus({ preventScroll: true })
      restoreFocus.current = false
    }
  }, [editing])
  function edit(click?: MouseEvent<HTMLElement>) {
    const caret = click && copyCaretAtClick(click, source)
    const display = element.current?.textContent ?? ''
    const continuation = element.current?.querySelector('[data-copy-continuation]')?.textContent
    const noWrapRanges = continuation && source.endsWith(continuation)
      ? [{ start: source.length - continuation.length, end: source.length }]
      : copyNoWrapRanges(display, source)
    const paragraphGaps = !inline && element.current ? captureCopyParagraphGaps(element.current) : undefined
    setEditing({ caret, noWrapRanges, paragraphGaps })
  }
  const Wrapper = inline ? 'span' : 'div'
  const Markdown = inline ? PortfolioInlineMarkdown : PortfolioMarkdown
  const previewProps = editing ? undefined : {
    role: 'group',
    // Restore focus after editing without adding static copy to the page's Tab order.
    tabIndex: -1,
    'aria-label': label,
    'aria-keyshortcuts': copyEditShortcut,
  }
  return (
    <Wrapper
      {...target}
      {...previewProps}
      ref={previewRef}
      className={cn(styles.preview, 'flow-root min-h-lh cursor-text')}
      onKeyDown={event => {
        if (event.target !== event.currentTarget || !isCopyEditShortcut(event.nativeEvent)) return
        event.preventDefault()
        event.stopPropagation()
        edit()
      }}
      onDoubleClick={event => {
        if (event.defaultPrevented || event.button !== 0 || !(event.target instanceof Element)) return
        // Links and other controls inside Markdown keep their own gestures.
        if (event.target.closest('a, button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable=false]), [role=button], [role=link]')) return
        edit(event)
      }}
    >
      {editing ? (
        <InlineCopyEditor
          {...editing}
          as={inline ? 'span' : 'p'}
          label={label}
          source={source}
          multiline={!inline}
          paragraphs={!inline}
          change={change}
          finish={focus => {
            restoreFocus.current = focus
            setEditing(null)
          }}
        />
      ) : (preview.trim() ? (children ?? <Markdown>{preview}</Markdown>) : compact ? label : 'Edit Notes')}
    </Wrapper>
  )
}

/** React owns the empty slot. The shared editor owns its contents for the edit session. */
export function InlineCopyEditor({
  as: Slot = 'span',
  ...options
}: Omit<MountCopyEditorOptions, 'anchor' | 'live'> & { as?: 'p' | 'span' }) {
  const slot = useRef<HTMLElement | null>(null)
  const bindSlot = useCallback((node: HTMLElement | null) => { slot.current = node }, [])
  const current = useEffectEvent(() => options)
  // The enclosing action's ref must be bound before the editor announces its session.
  useEffect(() => {
    const initial = current()
    return mountCopyEditor(slot.current!, {
      ...initial,
      multiline: initial.multiline ?? false,
      selectOnFocus: initial.selectOnFocus && initial.caret === undefined,
      live: true,
      change: text => current().change(text),
      finish: focus => current().finish(focus),
    })
  }, [])
  return <Slot ref={bindSlot} className={styles.editor} aria-label={options.label} data-inline-copy-editor="" />
}
