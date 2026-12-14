'use client'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { ButtonFace } from '@aaronmw/dev-panel/element-tuning'
import { useTuningTarget } from './tuningTargets'

export function useButtonFaceTarget(id: string | undefined, edit: () => void) {
  const { ref: bind, ...attributes } = useTuningTarget(id)
  const [face, setFace] = useState<ButtonFace | null>(null)
  const currentEdit = useRef(edit)
  useLayoutEffect(() => {
    currentEdit.current = edit
  }, [edit])
  const ref = useCallback(
    (node: HTMLElement | null) => {
      if (!node || !bind) return
      const change = (event: Event) => setFace((event as CustomEvent<ButtonFace | null>).detail)
      const editLabel = () => currentEdit.current()
      node.addEventListener('portfolio-button-face', change)
      node.addEventListener('portfolio-edit-label', editLabel)
      setFace(null)
      const detach = bind(node)
      return () => {
        node.removeEventListener('portfolio-button-face', change)
        node.removeEventListener('portfolio-edit-label', editLabel)
        detach?.()
      }
    },
    [bind],
  )
  return { ref, attributes, face }
}
