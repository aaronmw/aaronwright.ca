'use client'

import { createContext, useContext, type HTMLAttributes, type RefCallback, type ReactNode } from 'react'
import type { createPortfolioTuning } from './elementTuning'
import { pageCopy, type PageCopyField } from './pageCopyFields'
import { onePagerGroups, type OnePagerGroup } from './projects'

import type { ButtonFace } from '@aaronmw/dev-panel/element-tuning'

type ActionEvents = { ref: RefCallback<HTMLElement> } & Pick<HTMLAttributes<HTMLElement>, 'onMouseDown' | 'onClick' | 'onDoubleClick' | 'onKeyDown' | 'aria-keyshortcuts'>
export type RenderCopyAction = (label: string, events?: ActionEvents, face?: ButtonFace | null, labelEditor?: ReactNode) => ReactNode

/** Development supplies editors. Public components own the actual text and control markup. */
export const PageCopyContext = createContext<{
  projectGroups?: readonly OnePagerGroup[]
  tuning?: Pick<ReturnType<typeof createPortfolioTuning>, 'bind' | 'hasTarget'>
  text: (field: PageCopyField, render: (value: string) => ReactNode, editable: boolean) => ReactNode
  action: (id: string, source: string, label: string, render: RenderCopyAction) => ReactNode
} | null>(null)

export function useProjectGroups(): readonly OnePagerGroup[] {
  return useContext(PageCopyContext)?.projectGroups ?? onePagerGroups
}

export function PageText({ field, editable = true, children = value => value }: {
  field: PageCopyField
  editable?: boolean
  children?: (value: string) => ReactNode
}) {
  const editor = useContext(PageCopyContext)
  return editor ? editor.text(field, children, editable) : children(pageCopy[field])
}

export function PageAction({ id, source, label = `Edit ${source} label`, children }: {
  id: string
  source: string
  label?: string
  children: RenderCopyAction
}) {
  const editor = useContext(PageCopyContext)
  return editor ? editor.action(id, source, label, children) : children(source)
}
