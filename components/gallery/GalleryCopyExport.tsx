'use client'

import { useState } from 'react'
import { faCopy } from '@fortawesome/free-solid-svg-icons'
import { AdjustmentButton } from '../mosaic/MosaicAdjustmentButton'
import { AdjustmentTextarea } from '../mosaic/MosaicAdjustmentField'
import styles from '../mosaic/MosaicAdjustmentToolbar.module.css'

/** Shared clipboard feedback for Gallery's development-only authoring tools. */
export function GalleryCopyExport({
  text,
  label,
  exportLabel,
  disabled,
}: {
  text: string
  label: string
  exportLabel: string
  disabled?: boolean
}) {
  const [state, setState] = useState({ phase: 'idle', text })
  if (state.text !== text && state.phase !== 'pending')
    setState({ phase: 'idle', text })
  async function copy() {
    if (state.phase === 'pending') return
    setState({ phase: 'pending', text })
    try {
      await navigator.clipboard.writeText(text)
      setState({ phase: 'copied', text })
    } catch {
      setState({ phase: 'error', text })
    }
  }
  return (
    <>
      <div className={styles.row}>
        <AdjustmentButton
          icon={faCopy}
          pending={state.phase === 'pending'}
          disabled={disabled}
          onClick={copy}
        >
          {label}
        </AdjustmentButton>
        <span role="status">
          {state.phase === 'copied'
            ? 'Copied'
            : state.phase === 'error'
              ? 'Copy failed. Select the text below.'
              : ''}
        </span>
      </div>
      {state.phase === 'error' ? (
        <AdjustmentTextarea
          label={exportLabel}
          value={state.text}
          readOnly
          onFocus={event => event.currentTarget.select()}
        />
      ) : null}
    </>
  )
}
