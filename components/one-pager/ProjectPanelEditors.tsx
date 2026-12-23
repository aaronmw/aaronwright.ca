'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { CustomFieldContext } from '@aaronmw/dev-panel'
import type { CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import type { MosaicProject } from '../mosaic/types'
import type { ViewerAuthoring } from '../mosaic/ViewerAnnotations'
import { CardVideoEditor } from './CardVideoEditor'
import type { MountProjectEditor, PreviewSlot, ProjectEditor } from './devPanelFields'
import editorStyles from './ProjectPanelEditors.shadow.css?raw'
import type { MediaDraftStore } from './mediaDrafts'
import { ProjectAnnotationEditor } from './ProjectAnnotationEditor'
import { ProjectAnnotationList } from './ProjectAnnotationList'
import type { AnnotationEditorLocation } from '../mosaic/annotations'
import { useExperimentGallery } from '../mosaic/ExperimentGallery'

type EditorHost = {
  projectId: string
  editor: ProjectEditor
  node: HTMLElement
  context: CustomFieldContext
  previewSlot?: PreviewSlot
  location?: AnnotationEditorLocation
}

// Only this editor's rules belong in the root. The live gallery card keeps
// its original stylesheet through a named slot.
function mountEditorStyles(node: HTMLElement) {
  const root = node.getRootNode()
  if (!(root instanceof ShadowRoot) || root.querySelector('style[data-portfolio-editors]')) return
  const style = node.ownerDocument.createElement('style')
  style.setAttribute('data-portfolio-editors', '')
  style.textContent = editorStyles
  root.append(style)
}

export function useProjectEditorHosts() {
  const [hosts, setHosts] = useState<EditorHost[]>([])
  const mount = useCallback<MountProjectEditor>((projectId, editor, node, signal, context, location) => {
    if (!context) throw new Error('The project editor needs a dev-panel surface.')
    mountEditorStyles(node)
    const group = node.closest('details')
    if (group) group.open = editor === 'annotation'
    const previewSlot = editor === 'card-video' ? context.createPreviewSlot() : undefined
    const host = { projectId, editor, node, context, location, previewSlot }
    setHosts(current => [...current, host])
    signal.addEventListener('abort', () => {
      setHosts(current => current.filter(item => item !== host))
    }, { once: true })
  }, [])
  return { hosts, mount }
}

export function ProjectPanelEditor({ host, project, mediaStore, viewer, drafts }: {
  host: EditorHost
  project: MosaicProject
  mediaStore: MediaDraftStore
  drafts: CopyDrafts
  viewer?: ViewerAuthoring
}) {
  const { openAnnotation } = useExperimentGallery()
  const group = host.node.closest('details')
  const subscribe = useCallback((notify: () => void) => {
    group?.addEventListener('toggle', notify)
    return () => group?.removeEventListener('toggle', notify)
  }, [group])
  const expanded = useSyncExternalStore(subscribe, () => group?.open ?? true, () => false)
  if (!expanded) return null
  if (host.editor === 'card-video') return createPortal(
    <CardVideoEditor project={project} previewSlot={host.previewSlot}
      change={segments => mediaStore.changeSegments(project.id, project.media[0].id, segments)} />, host.node,
  )
  if (host.editor === 'annotations') return createPortal(
    <ProjectAnnotationList project={project} open={openAnnotation} drafts={drafts} />, host.node,
  )
  const { location } = host
  if (!location || !viewer || viewer.media.id !== location.mediaId || !viewer.targets[location.scope]) return null
  const note = viewer.media.annotations?.[location.scope]?.find(item => item.id === location.noteId)
  if (location.noteId && !note) return null
  return <ProjectAnnotationEditor location={location} note={note} viewer={viewer} mediaStore={mediaStore} host={host.node} context={host.context} />
}
