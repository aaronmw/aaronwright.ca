'use client'

import { useState } from 'react'
import { PortfolioMarkdown } from '../portfolio/presentation/PortfolioText'
import styles from './InlineNote.module.css'

function focusEditor(node: HTMLTextAreaElement | null) {
  node?.focus({ preventScroll: true })
}

export function InlineNote({
  label,
  source,
  preview,
  change,
}: {
  label: string
  source: string
  preview: string
  change: (value: string) => void
}) {
  const [editing, setEditing] = useState(false)
  if (editing)
    return (
      <textarea
        ref={focusEditor}
        aria-label={label}
        className={styles.field}
        rows={6}
        value={source}
        onChange={event => change(event.currentTarget.value)}
        onBlur={() => setEditing(false)}
      />
    )
  return (
    <div className={styles.preview}>
      <button
        type="button"
        className={styles.edit}
        aria-label={label}
        onClick={() => setEditing(true)}
      >
        {!preview.trim() && 'Edit Notes'}
      </button>
      <div className={styles.prose}>
        <PortfolioMarkdown>{preview}</PortfolioMarkdown>
      </div>
    </div>
  )
}
