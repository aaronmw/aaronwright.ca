'use client'

import { createPortal } from 'react-dom'
import type { ViewerAuthoring } from '../mosaic/ViewerAnnotations'
import { DevPanel } from './DevPanel'
import { CardVideoEditor } from './CardVideoEditor'
import { useAnnotationEditor } from './AnnotationEditor'
import type { PanelProps } from './devPanelFields'
import type { createMediaDraftStore } from './mediaDrafts'

export function ViewerDevPanel({
  context,
  store,
  ...panel
}: PanelProps & {
  context: ViewerAuthoring
  store: ReturnType<typeof createMediaDraftStore>
}) {
  const { project, media, reveal, getVideo, targets } = context
  const editor = useAnnotationEditor({
    media,
    reveal,
    getVideo,
    getTarget: scope => targets[scope],
    change: (scope, notes) =>
      store.changeAnnotations(project.id, media.id, scope, notes),
  })
  const coverVideo = media.video && project.media[0].id === media.id
  return (
    <>
      <DevPanel
        {...panel}
        viewer
        annotations={editor.controls}
        editing={editor.editing}
        drawing={editor.drawing}
        closeEditor={editor.cancel}
        video={
          coverVideo && (
            <CardVideoEditor
              project={project}
              change={segments =>
                store.changeSegments(project.id, media.id, segments)
              }
            />
          )
        }
      />
      {(['slide', 'before', 'after'] as const).map(scope => {
        const target = targets[scope]
        return (
          target && createPortal(editor.renderSurface(scope), target, scope)
        )
      })}
    </>
  )
}
