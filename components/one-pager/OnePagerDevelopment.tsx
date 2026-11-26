'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { GalleryDevelopmentControls } from '../gallery/GalleryDevelopment'
import { GalleryCopyExport } from '../gallery/GalleryCopyExport'
import { OnePager, type OnePagerProps } from './OnePager'
import { InlineNote } from './InlineNote'
import { createNoteDraftStore } from './noteDrafts'

/** Only the development route supplies an editor and reads local drafts. */
export function OnePagerDevelopment({
  projects,
  descriptions,
  ...props
}: OnePagerProps & {
  descriptions: Record<string, string>
}) {
  const store = useMemo(
    () => createNoteDraftStore(projects, descriptions),
    [projects, descriptions],
  )
  const drafts = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )
  const editable = useMemo(
    () => projects.map(project => store.comparisonCopy(project, drafts)),
    [projects, store, drafts],
  )
  const json = store.exportChanges(drafts)

  return (
    <GalleryDevelopmentControls
      projects={editable}
      galleryTitle={props.galleryTitle}
      namespace="portfolio.one-pager"
      vertical
      changeComparison={(project, field, text) => {
        const slide = project.media.find(media => media.comparison)!
        store.change(store.note(project.id, slide.id, field).key, text)
      }}
      notesExport={
        <GalleryCopyExport
          label="Copy changed Notes"
          exportLabel="Changed Notes JSON"
          text={json}
          disabled={!json}
        />
      }
      renderGallery={gallery => (
        <OnePager
          {...gallery}
          biography={props.biography}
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
      )}
    />
  )
}
