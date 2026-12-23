'use client'

import { useLayoutEffect } from 'react'
import { registerPanelShortcut, type CustomFieldContext } from '@aaronmw/dev-panel'
import { createPortal } from 'react-dom'
import type { ViewerAuthoring } from '../mosaic/ViewerAnnotations'
import type { AnnotationEditorLocation, SlideAnnotation } from '../mosaic/annotations'
import { useAnnotationEditor } from './AnnotationEditor'
import type { MediaDraftStore } from './mediaDrafts'

type Props = {
  host: HTMLElement
  context: CustomFieldContext
  location: AnnotationEditorLocation
  note?: SlideAnnotation
  mediaStore: MediaDraftStore
  viewer: ViewerAuthoring
}

export function ProjectAnnotationEditor({ host, context, location, note, mediaStore, viewer }: Props) {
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
    return registerPanelShortcut(() => leaveDrawing(() => context.focusFilter()), window, { panel: host })
  }, [drawing, host, context, leaveDrawing])
  return (
    <>
      {createPortal(editor.controls, host)}
      {target && createPortal(editor.renderSurface(location.scope), target)}
    </>
  )
}
