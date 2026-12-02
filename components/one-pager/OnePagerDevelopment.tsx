'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { OnePager, type OnePagerProps } from './OnePager'
import { InlineNote, InlineTitleEditor } from './InlineNote'
import { captionKey, createNoteDraftStore, introDraftKey, slideTitleKey } from './noteDrafts'
import { projectSlideTitle } from '../mosaic/projectSlides'
import { metadataText } from '@/lib/siteMetadata'
import { introHeadline } from './introCopy'
import { DevPanel } from './DevPanel'
import { ViewerDevPanel } from './ViewerDevPanel'
import { createMediaDraftStore, mergeMediaChanges } from './mediaDrafts'
import { createCardStore } from './cardPreferences'
import { serializeSettingsChanges } from './devPanelFields'

const subscribeToHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export function OnePagerDevelopment({
  projects,
  descriptions,
  ...props
}: OnePagerProps & { descriptions: Record<string, string> }) {
  // Hydrate the published captions before adding controls or restoring drafts.
  const captionsEditable = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot)
  const store = useMemo(
    () => createNoteDraftStore(projects, descriptions),
    [projects, descriptions],
  )
  const drafts = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )
  // Fast Refresh rebuilds this memo so newly added controls pick up their defaults.
  const cards = useMemo(() => createCardStore(), [])
  const preferences = useSyncExternalStore(
    cards.subscribe,
    cards.getSnapshot,
    cards.getServerSnapshot,
  )
  const mediaStore = useMemo(() => createMediaDraftStore(projects), [projects])
  const mediaDrafts = useSyncExternalStore(mediaStore.subscribe, mediaStore.getSnapshot, mediaStore.getServerSnapshot)
  const editable = useMemo(
    () => mediaStore.apply(projects, mediaDrafts).map(project => {
      const copy = store.comparisonCopy(project, drafts)
      const title = drafts[captionKey(project.id, 'title')]
      return title === undefined ? copy : { ...copy, title: metadataText(title) || project.title }
    }),
    [projects, store, drafts, mediaStore, mediaDrafts],
  )
  const headline = drafts[introDraftKey] ?? introHeadline
  const panel = {
    cards,
    changes: serializeSettingsChanges(preferences, mergeMediaChanges(store.changes(drafts), mediaStore.changes(mediaDrafts))),
  }
  function editCaption(key: string, published: string, label: string, inline = false) {
    const markdown = drafts[key] ?? published
    return (
      <InlineNote
        compact
        inline={inline}
        label={label}
        source={markdown}
        preview={markdown}
        change={value => store.change(key, value)}
      />
    )
  }
  return (
    <OnePager
      {...props}
      {...preferences}
      projects={editable}
      renderCaption={captionsEditable ? (project, group) => ({
        title: editCaption(
          captionKey(project.id, 'title'), project.title, `Edit ${project.title} title`, true,
        ),
        category: editCaption(
          captionKey(group.id, 'category'), group.title, `Edit category for ${project.title}`, true,
        ),
        summary: editCaption(
          captionKey(project.id, 'summary'), project.summary, `Edit ${project.title} description`,
        ),
      }) : undefined}
      toolbar={<DevPanel {...panel} />}
      viewerTools={context => <ViewerDevPanel key={context.media.id} {...panel} context={context} store={mediaStore} />}
      renderDetailTitle={(project, media, phase, fallback) => {
        const key = slideTitleKey(project.id, media.id, phase)
        const draft = drafts[key]
        return {
          title: draft === undefined ? fallback : projectSlideTitle(project, media, phase, draft),
          editor: finish => (
            <InlineTitleEditor
              key={key}
              label={`Edit ${project.title} ${fallback} title`}
              value={draft ?? fallback}
              change={text => store.change(key, text)}
              finish={finish}
            />
          ),
        }
      }}
      headlineEditor={
        <InlineNote
          compact
          label="Edit intro headline"
          source={headline}
          preview={headline}
          change={value => store.change(introDraftKey, value)}
        />
      }
      renderNote={(project, media, state) => {
        const note = store.note(
          project.id,
          media.id,
          media.comparison ? state : 'markdown',
        )
        const draft = drafts[note.key]
        const markdown = draft ?? note.published
        return {
          markdown,
          editor: (
            <InlineNote
              label={`Edit ${project.title} Notes`}
              source={draft ?? note.source}
              preview={markdown}
              change={text => store.change(note.key, text)}
            />
          ),
        }
      }}
    />
  )
}
