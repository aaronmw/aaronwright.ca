'use client'

import { MosaicProjectBlurb } from './MosaicProjectBlurb'
import { MosaicSlideNavigation } from './MosaicSlideNavigation'
import { projectSlideNotes } from './projectSlides'
import type { ComparisonState } from './types'
import type { MosaicViewerProps } from './useMosaicViewerTransition'
import type { Ref } from 'react'
import type { NotesExitHandle } from './notesPresentation'

/** Notes stay mounted as slides change; navigation and editors share their input boundary. */
export function MosaicViewerChrome({
  viewer,
  split,
  disabled,
  navigation,
  change,
  select,
  notesRef,
  notesVisible,
}: {
  viewer: MosaicViewerProps
  split: { value: number; state: ComparisonState }
  disabled: boolean
  navigation: boolean
  change: (value: number) => void
  select: (index: number) => void
  notesRef?: Ref<NotesExitHandle>
  notesVisible?: boolean
}) {
  const { project, index, projectSlides, viewerTools } = viewer
  const media = project.media[index]
  const note = viewer.renderNote?.(project, media, split.state)
  const contentKey = projectSlides
    ? `${media.id}:${media.comparison ? split.state : 'overview'}`
    : media.comparison
      ? split.state
      : undefined
  return (
    <>
      <MosaicProjectBlurb
        project={{
          ...project,
          longSummary:
            note?.markdown ?? projectSlideNotes(project, media, split.state),
        }}
        editor={note?.editor}
        contentKey={contentKey}
        video={media.video}
        visible={
          viewer.notesPresentation === 'gallery'
            ? Boolean(notesVisible)
            : !disabled
        }
        presentation={viewer.notesPresentation}
        closing={viewer.notesPresentation === 'gallery' && !viewer.open}
        exitRef={notesRef}
      />
      {navigation ? (
        <MosaicSlideNavigation
          media={project.media}
          index={index}
          disabled={disabled}
          select={select}
        />
      ) : null}
      {!disabled
        ? viewerTools?.(
            project,
            media.comparison ? { value: split.value, change } : null,
          )
        : null}
    </>
  )
}
