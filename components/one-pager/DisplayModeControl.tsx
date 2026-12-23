'use client'

import { cn } from '@/lib/cn'
import { useId, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { restoreButtonFocus } from '../portfolio/presentation/PortfolioButtonFace'
import {
  chooseDisplayMode,
  currentDisplayMode,
  displayModes,
  serverDisplayMode,
  subscribeDisplayMode,
} from '@/lib/displayMode'
import styles from './DisplayModeControl.module.css'

export function ProjectToolbar({ browse, viewer = false, ready = true, children }: {
  browse?: (button: HTMLButtonElement) => void
  viewer?: boolean
  ready?: boolean
  children?: ReactNode
}) {
  return (
    <div className={cn(styles.toolbar, 'flex items-center gap-stroke', !viewer && 'fixed z-4')} data-viewer={viewer || undefined}>
      {ready && <DisplayModeControl viewer={viewer} />}
      {ready && browse && (
        <MosaicViewerButton action="browse-projects" data-viewer-chrome={viewer || undefined}
          data-project-launcher="" aria-haspopup="dialog" onClick={event => browse(event.currentTarget)} />
      )}
      {children}
    </div>
  )
}

function DisplayModeControl({ viewer }: { viewer: boolean }) {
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
              restoreButtonFocus(trigger.current)
            }}
          />
        ))}
      </div>
    </div>
  )
}
