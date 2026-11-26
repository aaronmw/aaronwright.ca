import { useEffect, useId, useRef, type ReactNode } from 'react'
import { PortfolioIcon } from '../portfolio/presentation/PortfolioIcon'
import { MosaicViewerButton } from './MosaicViewerButton'
import styles from './MosaicAdjustmentToolbar.module.css'

/** The development panel becomes the existing editor dock once editing starts. */
export function MosaicAdjustmentPanel({
  children,
  editing,
  projectEditor,
  entryRef,
}: {
  children: ReactNode
  editing: boolean
  projectEditor: boolean
  entryRef: (node: HTMLButtonElement | null) => void
}) {
  const panelId = useId()
  const tooltipId = useId()
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (editing) {
      panelRef.current
        ?.querySelector<HTMLElement>('button, select, input')
        ?.focus({ preventScroll: true })
    }
  }, [editing])

  return (
    <>
      {!editing ? (
        <MosaicViewerButton
          buttonRef={entryRef}
          label="Project development tools"
          className={styles.devToolsTrigger}
          data-mosaic-dev-trigger
          aria-describedby={tooltipId}
          popoverTarget={panelId}
        >
          <PortfolioIcon name="settings" />
          <span
            id={tooltipId}
            role="tooltip"
            className={styles.devToolsTooltip}
          >
            Adjust project layout and media
          </span>
        </MosaicViewerButton>
      ) : null}
      <aside
        ref={panelRef}
        id={panelId}
        popover={editing ? undefined : 'auto'}
        className={styles.toolbar}
        data-project-editor={editing && projectEditor ? true : undefined}
        aria-label="Project cell adjustments"
      >
        {children}
      </aside>
    </>
  )
}
