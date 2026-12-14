'use client'

import { cn } from '@/lib/cn'
import { useId, useRef, useSyncExternalStore } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import {
  chooseDisplayMode,
  currentDisplayMode,
  displayModes,
  serverDisplayMode,
  subscribeDisplayMode,
} from '@/lib/displayMode'
import styles from './DisplayModeControl.module.css'

export function DisplayModeControl({ viewer = false }: { viewer?: boolean }) {
  const mode = useSyncExternalStore(
    subscribeDisplayMode,
    currentDisplayMode,
    serverDisplayMode,
  )
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  return (
    <div
      className={cn(styles.control, 'fixed z-4')}
      data-viewer={viewer || undefined}
      data-viewer-chrome={viewer || undefined}
      {...stopNavigationEventsPropagation()}
    >
      <MosaicViewerButton
        action={`mode-${mode}`}
        popoverTarget={id}
        buttonRef={node => {
          trigger.current = node
        }}
      />
      <div
        id={id}
        ref={panel}
        popover="auto"
        role="group"
        aria-label="Display mode"
        className={cn(styles.segments, 'fixed m-0 border-0 p-0')}
        onToggle={event => {
          if (event.newState === 'open')
            panel.current
              ?.querySelector<HTMLElement>('[aria-pressed="true"]')
              ?.focus({ preventScroll: true })
        }}
      >
        {displayModes.map(option => (
          <MosaicViewerButton
            key={option}
            action={`choose-${option}`}
            aria-pressed={option === mode}
            onClick={() => {
              chooseDisplayMode(option)
              panel.current?.hidePopover()
              trigger.current?.focus({ preventScroll: true })
            }}
          />
        ))}
      </div>
    </div>
  )
}
