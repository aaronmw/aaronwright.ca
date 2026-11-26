'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import { ExperimentGallery } from '../mosaic/ExperimentGallery'
import type { MosaicProject } from '../mosaic/types'
import { GalleryShelf } from './GalleryShelf'
import {
  DEFAULT_GALLERY_MEDIA_MODE,
  DEFAULT_GALLERY_PRESET,
  galleryPresets,
  type GalleryMediaMode,
  type GalleryPreset,
  type GallerySettings,
} from './settings'
import styles from './Gallery.module.css'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'

export type GalleryProps = { projects: MosaicProject[]; galleryTitle: string }

export function Gallery({
  projects,
  galleryTitle,
  preset = DEFAULT_GALLERY_PRESET,
  mode = DEFAULT_GALLERY_MEDIA_MODE,
  settings = galleryPresets[preset].settings,
  toolbar,
  viewerTools,
}: GalleryProps & {
  preset?: GalleryPreset
  mode?: GalleryMediaMode
  settings?: GallerySettings
  toolbar?: ReactNode
  viewerTools?: MosaicViewerProps['viewerTools']
}) {
  const [preparing, setPreparing] = useState<string | null>(null)
  const maxRatio = Math.max(
    ...projects.map(
      project => project.media[0].width / project.media[0].height,
    ),
  )
  return (
    <div
      style={
        {
          '--gallery-target-height': `${settings.height}px`,
          '--gallery-gap': `${settings.gap}px`,
          '--gallery-thickness': `${settings.thickness}px`,
          '--gallery-tilt': `${settings.tilt}deg`,
          '--gallery-hover-scale': settings.hoverScale,
          '--gallery-inactive-opacity': settings.inactiveOpacity,
          '--gallery-max-ratio': maxRatio,
        } as CSSProperties
      }
    >
      <ExperimentGallery
        projects={projects}
        basePath="/gallery"
        galleryTitle={galleryTitle}
        className={styles.root}
        logoClassName={styles.logo}
        logoDisabled={preparing !== null}
        toolbar={preparing === null ? toolbar : undefined}
        viewerTools={viewerTools}
        projectSlides
        notesPresentation="gallery"
      >
        <GalleryShelf
          projects={projects}
          preset={preset}
          mode={mode}
          settings={settings}
          preparing={preparing}
          onPreparingChange={setPreparing}
        />
      </ExperimentGallery>
    </div>
  )
}
