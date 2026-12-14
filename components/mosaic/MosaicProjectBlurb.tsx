'use client'

import { cn } from '@/lib/cn'
import { useId, type ReactNode, type Ref } from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { DEFAULT_MOSAIC_BLURB_POSITION } from './blurbPosition'
import type { MosaicProject } from './types'
import styles from './MosaicViewer.module.css'
import { MosaicViewerButton } from './MosaicViewerButton'
import { MosaicProjectLink } from './MosaicProjectLink'
import { MosaicBlurbInk } from './MosaicBlurbInk'
import { useMosaicBlurbMotion } from './useMosaicBlurbMotion'
import { MosaicBlurbRegion } from './MosaicBlurbContent'
import {
  galleryNotesPosition,
  type NotesPresentation,
  type NotesExitHandle,
} from './notesPresentation'

export function MosaicProjectBlurb({
  project,
  video,
  visible,
  contentKey,
  editor,
  presentation = 'default',
  closing = false,
  exitRef,
}: {
  project: Pick<
    MosaicProject,
    'id' | 'title' | 'longSummary' | 'blurbPosition' | 'url'
  >
  video: boolean
  visible: boolean
  contentKey?: string
  editor?: ReactNode
  presentation?: NotesPresentation
  closing?: boolean
  exitRef?: Ref<NotesExitHandle>
}) {
  const contentId = useId()
  const present = Boolean(editor || project.longSummary?.trim())
  const position =
    presentation === 'gallery'
      ? galleryNotesPosition(project.blurbPosition)
      : (project.blurbPosition ?? DEFAULT_MOSAIC_BLURB_POSITION)
  const {
    bindings,
    layer,
    panel,
    content,
    control,
    anchor,
    collapsed,
    toggleTabIndex,
    settledCollapsed,
    animating,
    toggle,
  } = useMosaicBlurbMotion(visible, present, {
    presentation,
    closing,
    exitRef,
    placement: `${position.vertical}:${position.horizontal}`,
  })
  if (!present) return null
  const contentHidden = settledCollapsed || animating || closing
  const title = project.title.replace(/\u00ad/g, '')

  return (
    <div
      ref={layer}
      className={cn(styles.blurbLayer, 'pointer-events-none absolute inset-0 z-2 grid items-start justify-items-start')}
      data-notes={presentation}
      data-vertical={position.vertical}
      data-horizontal={position.horizontal}
      data-video={video || undefined}
      data-visible={visible || undefined}
      data-collapsed={settledCollapsed || undefined}
      data-animating={animating || undefined}
      inert={!visible || closing}
    >
      <aside
        ref={panel}
        className={cn(styles.blurb, 'pointer-events-auto relative z-1 flex min-h-0 w-full flex-col bg-portfolio-surface p-0 text-left text-[16px] text-portfolio-text select-text')}
        aria-label={`${title} overview`}
        aria-hidden={contentHidden}
        inert={contentHidden}
        {...stopNavigationEventsPropagation()}
      >
        <MosaicViewerButton
          className="absolute top-0 right-0"
          action="minimize"
          aria-controls={contentId}
          onClick={toggle}
        />
        <MosaicBlurbRegion
          id={contentId}
          label={`${title} description`}
          className={styles.blurbContent}
          markdown={project.longSummary ?? ''}
          stateKey={contentKey}
          measureRef={content}
          editor={editor}
        />
        {project.url ? (
          <MosaicProjectLink
            projectId={project.id}
            href={project.url}
            title={project.title}
          />
        ) : null}
      </aside>
      <span
        ref={anchor}
        className={styles.blurbAnchor}
        aria-hidden="true"
      />
      <MosaicViewerButton
        buttonRef={control}
        className={styles.blurbToggle}
        action={collapsed ? 'show-details' : 'hide-details'}
        aria-controls={contentId}
        aria-expanded={!collapsed}
        tabIndex={toggleTabIndex}
        onClick={toggle}
        disabled={closing}
        {...stopNavigationEventsPropagation()}
      />
      <MosaicBlurbInk bindings={bindings} />
    </div>
  )
}
