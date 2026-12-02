'use client'

import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import { bindCopyInput, bindEditableCopy } from '@aaronmw/dev-panel/editable-copy'
import { PortfolioInlineMarkdown, PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import styles from './InlineNote.module.css'

export function InlineNote({
  label,
  source,
  preview,
  change,
  compact = false,
  inline = false,
}: {
  compact?: boolean
  inline?: boolean
  label: string
  source: string
  preview: string
  change: (value: string) => void
}) {
  const element = useRef<HTMLElement | null>(null)
  const current = useEffectEvent(() => ({ label, source, change }))
  useLayoutEffect(() => {
    const binding = bindEditableCopy(element.current!, {
      get label() { return current().label },
      getSource: () => current().source,
      change: text => current().change(text),
      multiline: !inline,
      live: true,
      rows: inline ? 1 : compact ? 3 : 6,
      editorClassName: compact ? `${styles.field} ${styles.compactField}` : styles.field,
    })
    return () => binding.dispose()
  }, [compact, inline])

  const Wrapper = inline ? 'span' : 'div'
  const Markdown = inline ? PortfolioInlineMarkdown : PortfolioMarkdown
  return (
    <Wrapper
      ref={node => { element.current = node }}
      className={styles.preview}
      role="group"
      tabIndex={0}
      aria-label={label}
      aria-keyshortcuts="F2"
    >
      {preview.trim() ? <Markdown>{preview}</Markdown> : compact ? label : 'Edit Notes'}
    </Wrapper>
  )
}

export function InlineTitleEditor({
  label,
  value,
  change,
  finish,
}: {
  label: string
  value: string
  change: (value: string) => void
  finish: (restoreFocus: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const current = useEffectEvent(() => ({ value, change, finish }))
  useLayoutEffect(() => bindCopyInput(input.current!, {
    source: current().value,
    change: text => current().change(text),
    finish: restoreFocus => current().finish(restoreFocus),
    multiline: false,
    selectOnFocus: true,
  }), [])
  return (
    <input
      ref={input}
      data-inline-copy-editor=""
      aria-label={label}
      className={styles.titleField}
      defaultValue={value}
    />
  )
}
