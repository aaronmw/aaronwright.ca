'use client'

import { useLayoutEffect } from 'react'
import { registerPanelShortcut } from '@aaronmw/dev-panel'
import { createPortal } from 'react-dom'
import type { ViewerAuthoring } from '../mosaic/ViewerAnnotations'
import type { AnnotationEditorLocation, SlideAnnotation } from '../mosaic/annotations'
import { useAnnotationEditor } from './AnnotationEditor'
import type { MediaDraftStore } from './mediaDrafts'

type Props = {
  host: HTMLElement
  location: AnnotationEditorLocation
  note?: SlideAnnotation
  mediaStore: MediaDraftStore
  viewer: ViewerAuthoring
}

export function ProjectAnnotationEditor({ host, location, note, mediaStore, viewer }: Props) {
  const { project, media } = viewer
  const target = viewer.targets[location.scope]
  const editor = useAnnotationEditor({
    media, scope: location.scope, note,
    reveal: viewer.reveal,
    getVideo: viewer.getVideo,
    getTarget: scope => viewer.targets[scope],
    change: (scope, notes) => mediaStore.changeAnnotations(project.id, media.id, scope, notes),
  })
  const { drawing, leaveDrawing } = editor
  useLayoutEffect(() => {
    if (!drawing) return
    const popup = host.closest<HTMLElement>('.dp-tuning-toolbar')
    if (!popup) return
    return registerPanelShortcut(() => leaveDrawing(() => {
      popup.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true })
    }), window, { panel: popup })
  }, [drawing, host, leaveDrawing])
  return (
    <>
      {createPortal(editor.controls, host)}
      {target && createPortal(editor.renderSurface(location.scope), target)}
    </>
  )
}
