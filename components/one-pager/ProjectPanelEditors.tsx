'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import type { MosaicProject } from '../mosaic/types'
import type { ViewerAuthoring } from '../mosaic/ViewerAnnotations'
import { CardVideoEditor } from './CardVideoEditor'
import type { MountProjectEditor, ProjectEditor } from './devPanelFields'
import type { MediaDraftStore } from './mediaDrafts'
import { ProjectAnnotationEditor } from './ProjectAnnotationEditor'
import { ProjectAnnotationList } from './ProjectAnnotationList'
import type { AnnotationEditorLocation } from '../mosaic/annotations'
import { useExperimentGallery } from '../mosaic/ExperimentGallery'

type EditorHost = { projectId: string; editor: ProjectEditor; node: HTMLElement; location?: AnnotationEditorLocation }

export function useProjectEditorHosts() {
  const [hosts, setHosts] = useState<EditorHost[]>([])
  const mount = useCallback<MountProjectEditor>((projectId, editor, node, signal, location) => {
    const group = node.closest('details')
    if (group) group.open = editor === 'annotation'
    const host = { projectId, editor, node, location }
    setHosts(current => [...current, host])
    signal.addEventListener('abort', () => setHosts(current => current.filter(item => item !== host)), { once: true })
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
    <CardVideoEditor project={project}
      change={segments => mediaStore.changeSegments(project.id, project.media[0].id, segments)} />, host.node,
  )
  if (host.editor === 'annotations') return createPortal(
    <ProjectAnnotationList project={project} open={openAnnotation} drafts={drafts} />, host.node,
  )
  const { location } = host
  if (!location || !viewer || viewer.media.id !== location.mediaId || !viewer.targets[location.scope]) return null
  const note = viewer.media.annotations?.[location.scope]?.find(item => item.id === location.noteId)
  if (location.noteId && !note) return null
  return <ProjectAnnotationEditor location={location} note={note} viewer={viewer} mediaStore={mediaStore} host={host.node} />
}
