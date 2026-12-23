'use client'
import { useContext, useCallback, type ComponentProps, type ReactNode } from 'react'
import { PageAction, type RenderCopyAction } from '../../one-pager/PageCopy'
import { ActionScope, ActionSlideScope } from '../../one-pager/ActionScope'
import type { ButtonFace } from '@aaronmw/dev-panel/element-tuning'
import { actionDefaults, actionFace, actionKey, slideActions, type ActionId } from './actionFaces'
import { faceAttributes, PortfolioButtonFace } from './PortfolioButtonFace'

type ButtonProps = Omit<ComponentProps<'button'>, 'children' | 'ref'> & {
  action: ActionId
  instance?: string
  authoredLabel?: string
  'data-viewer-chrome'?: boolean | string
  buttonRef?: (node: HTMLButtonElement | null) => void
}

function ActionButton({
  action,
  buttonRef,
  label,
  face,
  events,
  labelEditor,
  onClick,
  onKeyDown,
  ...props
}: ButtonProps & {
  label: string
  face: ButtonFace
  labelEditor?: ReactNode
  events?: Parameters<RenderCopyAction>[1]
}) {
  const editRef = events?.ref
  const ref = useCallback(
    (node: HTMLButtonElement | null) => {
      buttonRef?.(node)
      const unbind = editRef?.(node)
      return () => {
        unbind?.()
        buttonRef?.(null)
      }
    },
    [buttonRef, editRef],
  )
  const defaultLabel = label === actionDefaults[action][0]
  // The accessible name can include the destination while the tooltip stays short.
  const accessibleLabel = defaultLabel && !face.showLabel ? props['aria-label'] ?? label : label
  const appearance = faceAttributes(face, accessibleLabel, props.className)
  const content = <PortfolioButtonFace face={face} label={label} labelEditor={labelEditor}
    leftName={actionDefaults[action][1]} rightName={actionDefaults[action][1] === 'right' ? 'right' : undefined} />
  if (labelEditor) {
    return <span {...events} {...appearance} data-viewer-chrome={props['data-viewer-chrome']}>{content}</span>
  }
  return (
    <button
      type="button"
      {...props}
      {...events}
      {...appearance}
      ref={ref}
      aria-keyshortcuts={
        [props['aria-keyshortcuts'], events?.['aria-keyshortcuts']].filter(Boolean).join(' ') ||
        undefined
      }
      aria-label={
        face.showLabel ? (defaultLabel ? props['aria-label'] : undefined) : accessibleLabel
      }
      title={face.showLabel && defaultLabel ? props.title : undefined}
      onClick={event => {
        events?.onClick?.(event)
        if (!event.defaultPrevented) onClick?.(event)
      }}
      onKeyDown={event => {
        events?.onKeyDown?.(event)
        if (!event.defaultPrevented) onKeyDown?.(event)
      }}
    >
      {content}
    </button>
  )
}

export function PortfolioButton({ action, instance, authoredLabel, ...props }: ButtonProps) {
  const project = useContext(ActionScope)
  const slide = useContext(ActionSlideScope)
  const source = authoredLabel ?? actionDefaults[action][0]
  return (
    <PageAction
      id={actionKey(action, project, instance ?? (slideActions.has(action) ? slide : undefined))}
      source={source}
    >
      {(label, events, face, labelEditor) => (
        <ActionButton
          {...props}
          action={action}
          events={events}
          labelEditor={labelEditor}
          label={label}
          face={face ?? actionFace(action)}
        />
      )}
    </PageAction>
  )
}
