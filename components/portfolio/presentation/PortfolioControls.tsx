'use client'
import { useContext, useCallback, type ComponentProps, type ReactNode } from 'react'
import { PageAction, type RenderCopyAction } from '../../one-pager/PageCopy'
import { ActionScope } from '../../one-pager/ActionScope'
import type { ButtonFace } from '@aaronmw/dev-panel/element-tuning'
import { actionDefaults, actionFace, actionKey, type ActionId } from './actionFaces'
import { faceAttributes, PortfolioButtonFace } from './PortfolioButtonFace'

type ButtonProps = Omit<ComponentProps<'button'>, 'children' | 'ref'> & {
  action: ActionId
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
  const appearance = faceAttributes(face, label, props.className)
  const content = <PortfolioButtonFace face={face} label={label} labelEditor={labelEditor}
    leftName={actionDefaults[action][1]} rightName={action === 'next-detail' ? 'right' : undefined} />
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
        face.showLabel ? (label === actionDefaults[action][0] ? props['aria-label'] : undefined) : label
      }
      title={face.showLabel && label === actionDefaults[action][0] ? props.title : undefined}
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

export function PortfolioButton({ action, ...props }: ButtonProps) {
  const project = useContext(ActionScope)
  const [source] = actionDefaults[action]
  return (
    <PageAction
      id={actionKey(action, project)}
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
