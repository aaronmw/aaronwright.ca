'use client'

import { DisplayModeControl } from '../one-pager/DisplayModeControl'
import { MosaicProjectBlurb } from './MosaicProjectBlurb'
import { MosaicSlideNavigation } from './MosaicSlideNavigation'
import { projectSlideNotes } from './projectSlides'
import type { ComparisonState } from './types'
import type { MosaicViewerProps } from './useMosaicViewerTransition'
import type { ReactNode, Ref } from 'react'
import type { NotesExitHandle } from './notesPresentation'

/** Notes stay mounted as slides change; navigation and editors share their input boundary. */
export function MosaicViewerChrome({
  viewer,
  split,
  disabled,
  navigation,
  select,
  notesRef,
  notesVisible,
  tools,
}: {
  viewer: MosaicViewerProps
  split: { value: number; state: ComparisonState }
  disabled: boolean
  navigation: boolean
  select: (index: number) => void
  notesRef?: Ref<NotesExitHandle>
  notesVisible?: boolean
  tools?: ReactNode
}) {
  const { project, index, projectSlides } = viewer
  const media = project.media[index]
  const note = !viewer.dockedDetails ? viewer.renderNote?.(project, media, split.state) : undefined
  const contentKey = projectSlides
    ? `${media.id}:${media.comparison ? split.state : 'overview'}`
    : media.comparison
      ? split.state
      : undefined
  return (
    <>
      {!disabled && <DisplayModeControl viewer />}
      {!viewer.dockedDetails && <MosaicProjectBlurb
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
      />}
      {navigation ? (
        <MosaicSlideNavigation
          media={project.media}
          index={index}
          disabled={disabled}
          select={select}
        />
      ) : null}
      {!disabled && tools}
    </>
  )
}
