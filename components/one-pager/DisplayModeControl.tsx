'use client'

import { useId, useRef, useSyncExternalStore } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { PortfolioIcon } from '../portfolio/presentation/PortfolioIcon'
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
      className={styles.control}
      data-viewer={viewer || undefined}
      {...stopNavigationEventsPropagation()}
    >
      <MosaicViewerButton
        label={`Display mode: ${mode}`}
        popoverTarget={id}
        buttonRef={node => {
          trigger.current = node
        }}
      >
        <PortfolioIcon name={mode} />
      </MosaicViewerButton>
      <div
        id={id}
        ref={panel}
        popover="auto"
        role="group"
        aria-label="Display mode"
        className={styles.segments}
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
            label={option[0].toUpperCase() + option.slice(1)}
            aria-pressed={option === mode}
            onClick={() => {
              chooseDisplayMode(option)
              panel.current?.hidePopover()
              trigger.current?.focus({ preventScroll: true })
            }}
          >
            <PortfolioIcon name={option} />
          </MosaicViewerButton>
        ))}
      </div>
    </div>
  )
}
